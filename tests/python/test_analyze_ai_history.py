import importlib.util
import json
import unittest
from pathlib import Path

spec = importlib.util.spec_from_file_location('ai_history', Path(__file__).resolve().parents[2] / 'tools/analyze_ai_history.py')
module = importlib.util.module_from_spec(spec)
spec.loader.exec_module(module)


class HistoryTests(unittest.TestCase):
    def entry(self, second, details, source='gemini-api', ident=None):
        return dict(id=ident or f'{second}-{len(details)}', timestamp=f'2026-11-30T10:{second//60:02}:{second%60:02}Z',
                    source=source, message='private text must not be exported', details=json.dumps(details))

    def run_analysis(self, entries):
        return module.analyze(('\n'.join(json.dumps(e) for e in entries)).encode())

    def test_dedup_and_retry_denominators_and_private_output(self):
        base = dict(requestId='private-request', purpose='translation', model='model', keyAlias='key')
        def event(at, name, **kw):
            return self.entry(at, {**base, 'event':name, **kw})
        events = [event(0,'gemini_queue_enqueued'), event(1,'gemini_request_attempt', physicalAttempt=1),
                  event(2,'gemini_request_result', physicalAttempt=1,statusCode=503,outcome='failed',durationMs=1000),
                  event(3,'gemini_key_rotation',statusCode=503),
                  event(4,'gemini_request_attempt',physicalAttempt=2),
                  event(6,'gemini_request_result',physicalAttempt=2,outcome='success',durationMs=2000),
                  event(7,'gemini_request_summary',outcome='success',physicalRequests=2,durationMs=7000)]
        events.append(events[2])
        r = self.run_analysis(events)
        self.assertEqual(r['physical']['http503'], dict(k=1,n=2,percent=50.0))
        self.assertEqual(r['logical']['any503']['percent'], 100)
        self.assertEqual(r['logical']['first_result_503']['percent'],100)
        self.assertEqual(r['snapshot']['duplicate'],1)
        self.assertNotIn('private',json.dumps(r))

    def test_resumed_stage_excluded_and_batch_wait_separated(self):
        def stage(at, name, run='r', status=None):
            d = dict(lectureId='private-lecture',stage=name)
            if status:
                d['status']=status
            else:
                d['jobId']=f'{run}:{name}:private-lecture'
            return self.entry(at,d,'archive-pipeline')
        r = self.run_analysis([stage(0,'transcription'),stage(10,'transcription',status='succeeded'),
            stage(20,'notes'),stage(40,'notes',status='succeeded'),
            stage(60,'translation'),stage(90,'translation',status='succeeded')])
        self.assertEqual(r['totals']['audio_ita_eng_processing_seconds']['mean'],60)
        self.assertEqual(r['totals']['audio_ita_eng_elapsed_seconds']['mean'],90)
        r = self.run_analysis([stage(0,'notes'),stage(10,'notes'),stage(30,'notes',status='succeeded')])
        self.assertEqual(r['stages']['notes']['success_seconds']['n'],0)
        self.assertEqual(r['stages']['notes']['resumed_terminal_segments'],1)
        self.assertEqual(r['censored_stages'][0]['seconds_to_next_start_or_cut'],10)

    def test_failure_recovery_and_missing_attempt_are_not_successes(self):
        def stage(at,name,run='r',status=None):
            d=dict(lectureId='L',stage=name)
            d.update({'status':status} if status else {'jobId':f'{run}:{name}:L'})
            return self.entry(at,d,'archive-pipeline')
        r=self.run_analysis([stage(0,'notes'),stage(10,'notes',status='succeeded'),
            stage(11,'translation'),stage(20,'translation',status='failed'),
            stage(30,'translation','retry'),stage(50,'translation',status='succeeded')])
        self.assertNotIn('ita_eng_elapsed_seconds',r['totals'])
        self.assertEqual(r['recovery_inclusive_totals']['ita_eng_elapsed_including_recovery_seconds']['mean'],50)
        self.assertEqual(r['unique_translation_lectures'],dict(observed=1,succeeded=1))
        b=dict(requestId='req',purpose='translation',model='m',physicalAttempt=1)
        r=self.run_analysis([self.entry(0,dict(**b,event='gemini_queue_enqueued')),
                             self.entry(1,dict(**b,event='gemini_request_attempt'))])
        self.assertEqual(r['logical']['first_results_missing'],1)
        self.assertEqual(r['physical']['resolved'],0)


if __name__ == '__main__':
    unittest.main()
