"""Offline aggregate of app.log. Never sends requests or exports source content/IDs."""
import argparse
import hashlib
import json
import math
from collections import Counter, defaultdict
from datetime import datetime
from pathlib import Path
from statistics import mean, median
from zoneinfo import ZoneInfo


def instant(value):
    return datetime.fromisoformat(value.replace('Z', '+00:00')).timestamp()


def quantile(values, p):
    values = sorted(values)
    offset = (len(values) - 1) * p
    lo, hi = math.floor(offset), math.ceil(offset)
    return values[lo] + (values[hi] - values[lo]) * (offset - lo)


def stats(values):
    values = list(values)
    if not values:
        return {'n': 0}
    return dict(n=len(values), mean=mean(values), median=median(values),
                p90=quantile(values, .9), minimum=min(values), maximum=max(values))


def proportion(k, n):
    if not n:
        return {'k': k, 'n': n, 'percent': None}
    z = 1.96
    p = k / n
    center = (p + z*z/(2*n)) / (1+z*z/n)
    radius = z*math.sqrt(p*(1-p)/n + z*z/(4*n*n))/(1+z*z/n)
    return dict(k=k, n=n, percent=100*p,
                wilson95_percent=[100*(center-radius), 100*(center+radius)])


def aggregate(results):
    return dict(resolved=len(results), outcomes=dict(Counter(
        'success' if d.get('outcome') == 'success' else d.get('errorCategory', 'unknown') for d in results)),
        http503=proportion(sum(d.get('statusCode') == 503 for d in results), len(results)),
        success=proportion(sum(d.get('outcome') == 'success' for d in results), len(results)),
        duration_seconds=stats(d['durationMs']/1000 for d in results if 'durationMs' in d))


def analyze(raw):
    entries, seen, malformed, duplicate = [], set(), 0, 0
    for line in raw.decode('utf-8-sig').splitlines():
        try:
            e = json.loads(line)
            e['_time'] = instant(e['timestamp'])
            if e.get('id') and e['id'] in seen:
                duplicate += 1
                continue
            seen.add(e.get('id'))
            try:
                d = json.loads(e.get('details') or '{}')
            except (ValueError, TypeError):
                d = {}
            e['_d'] = d if isinstance(d, dict) else {}
            entries.append(e)
        except (ValueError, KeyError, TypeError):
            malformed += 1
    entries.sort(key=lambda e: e['_time'])
    if not entries:
        raise ValueError('No valid log entries')
    cut = entries[-1]['_time']
    episodes, current, results, starts = [], {}, [], 0
    stage_current, stages, unmatched_ends = {}, [], 0
    waits, pending_waits = [], defaultdict(list)
    event_counts = Counter()
    for e in entries:
        d, t = e['_d'], e['_time']
        event = d.get('event', '')
        event_counts[event] += 1
        rid = d.get('requestId') or d.get('actionId')
        if event.startswith('gemini_') and rid:
            if event == 'gemini_queue_enqueued' or rid not in current:
                ep = dict(start=t, purpose=d.get('purpose'), results=[], starts=[], summary=None,
                          enqueued=event == 'gemini_queue_enqueued')
                episodes.append(ep)
                current[rid] = ep
            ep = current[rid]
            if event == 'gemini_request_attempt':
                starts += 1
                ep['starts'].append(d)
            elif event == 'gemini_request_result':
                record = {**d, '_time': t}
                results.append(record)
                ep['results'].append(record)
            elif event == 'gemini_request_summary':
                ep['summary'] = d
                ep['end'] = t
            elif event == 'gemini_wait_started':
                pending_waits[(rid, d.get('model'), d.get('keyAlias'))].append(t)
            elif event == 'gemini_wait_finished':
                q = pending_waits[(rid, d.get('model'), d.get('keyAlias'))]
                if q:
                    waits.append(t-q.pop(0))
        if e['source'] == 'archive-pipeline' and d.get('lectureId') and d.get('stage'):
            key = (d['lectureId'], d['stage'])
            if d.get('jobId'):
                previous = stage_current.get(key)
                run = d['jobId'].split(':')[0]
                resumed = bool(previous and previous['run'] == run)
                s = dict(start=t, stage=d['stage'], run=run, lecture=d['lectureId'],
                         resumed=resumed, prior=previous if resumed else None)
                stage_current[key] = s
                stages.append(s)
            elif d.get('status'):
                s = stage_current.pop(key, None)
                if s:
                    s.update(end=t, status=d['status'], failure=d.get('failureKind'))
                else:
                    unmatched_ends += 1
    complete_eps = [ep for ep in episodes if ep['summary']]
    observed_eps = [ep for ep in episodes if ep['enqueued'] and ep['starts']]
    model = defaultdict(list)
    purpose = defaultdict(list)
    day = defaultdict(list)
    hour = defaultdict(list)
    for d in results:
        model[d.get('model', 'unknown')].append(d)
        purpose[d.get('purpose', 'unknown')].append(d)
        local = datetime.fromtimestamp(d['_time'], ZoneInfo('Europe/Rome'))
        day[local.date().isoformat()].append(d)
        hour[f'{local.hour:02}:00'].append(d)
    transitions = defaultdict(list)
    for ep in episodes:
        for a, b in zip(ep['results'], ep['results'][1:]):
            category = '503' if a.get('statusCode') == 503 else 'success' if a.get('outcome') == 'success' else 'other'
            transitions[category].append(b)
    continuous_success = [s for s in stages if s.get('status') == 'succeeded' and not s['resumed']]
    # A start replaced by another start is right-censored, not a completed sample.
    runs = defaultdict(dict)
    for s in stages:
        runs[(s['run'], s['lecture'])][s['stage']] = s
    totals = defaultdict(list)
    for group in runs.values():
        if all(k in group and group[k].get('status') == 'succeeded' and not group[k]['resumed']
               for k in ('notes', 'translation')):
            n, tr = group['notes'], group['translation']
            totals['ita_eng_processing_seconds'].append(n['end']-n['start'] + tr['end']-tr['start'])
            totals['ita_eng_elapsed_seconds'].append(tr['end']-n['start'])
            if 'transcription' in group and group['transcription'].get('status') == 'succeeded' and not group['transcription']['resumed']:
                a = group['transcription']
                totals['audio_ita_eng_processing_seconds'].append(a['end']-a['start'] + n['end']-n['start'] + tr['end']-tr['start'])
                totals['audio_ita_eng_elapsed_seconds'].append(tr['end']-a['start'])
    summaries = [ep['summary'] for ep in complete_eps]
    terminal = [s for s in stages if 'status' in s]
    output = dict(snapshot=dict(sha256=hashlib.sha256(raw).hexdigest(), bytes=len(raw),
        first=entries[0]['timestamp'], last=entries[-1]['timestamp'], entries=len(entries),
        malformed=malformed, duplicate=duplicate),
        physical=dict(started=starts, **aggregate(results),
                      unmatched_balance=starts-len(results)),
        models={k: aggregate(v) for k,v in sorted(model.items())},
        purposes={k: aggregate(v) for k,v in sorted(purpose.items())},
        days={k: aggregate(v) for k,v in sorted(day.items())},
        local_hours={k: aggregate(v) for k,v in sorted(hour.items())},
        transitions={k: aggregate(v) for k,v in transitions.items()},
        logical=dict(observed=len(observed_eps), closed=len(complete_eps),
            any503=proportion(sum(any(d.get('statusCode') == 503 for d in ep['results']) for ep in observed_eps),len(observed_eps)),
            first_result_503=proportion(sum(ep['results'][0].get('statusCode') == 503 for ep in observed_eps if ep['results']),sum(bool(ep['results']) for ep in observed_eps)),
            outcomes=dict(Counter(s['outcome'] for s in summaries)),
            attempts=stats(s['physicalRequests'] for s in summaries),
            duration_seconds=stats(s['durationMs']/1000 for s in summaries),
            by_purpose={k: dict(n=len(v), success=sum(s['outcome']=='success' for s in v),
                                duration_seconds=stats(s['durationMs']/1000 for s in v),
                                attempts=stats(s['physicalRequests'] for s in v))
                        for k in sorted({s['purpose'] for s in summaries})
                        for v in [[s for s in summaries if s['purpose']==k]]}),
        time=dict(physical_seconds=sum(d.get('durationMs',0)/1000 for d in results),
            success_seconds=sum(d.get('durationMs',0)/1000 for d in results if d.get('outcome')=='success'),
            http503_seconds=sum(d.get('durationMs',0)/1000 for d in results if d.get('statusCode')==503),
            timeout_seconds=sum(d.get('durationMs',0)/1000 for d in results if d.get('errorCategory')=='timeout'),
            matched_pacing_wait_seconds=sum(waits), matched_pacing_waits=len(waits),
            unmatched_waits=sum(map(len,pending_waits.values()))),
        stages={k: dict(success_seconds=stats(s['end']-s['start'] for s in continuous_success if s['stage']==k),
            terminal_outcomes=dict(Counter(s['status'] for s in terminal if s['stage']==k)),
            resumed_terminal_segments=sum(s['resumed'] for s in terminal if s['stage']==k),
            starts=sum(s['stage']==k for s in stages)) for k in ('transcription','notes','translation')},
        totals={k: stats(v) for k,v in totals.items()},
        censored_stages=[dict(stage=s['stage'], seconds_to_log_cut=cut-s['start'],
                             resumed=s['resumed']) for s in stages if 'end' not in s],
        stage_unmatched_ends=unmatched_ends)
    return output


def main():
    p = argparse.ArgumentParser(description=__doc__)
    p.add_argument('--log', type=Path, required=True)
    p.add_argument('--output', type=Path, required=True)
    args = p.parse_args()
    output = analyze(args.log.read_bytes())
    args.output.parent.mkdir(parents=True, exist_ok=True)
    args.output.write_text(json.dumps(output, indent=2, ensure_ascii=False)+'\n', encoding='utf-8')
    print(json.dumps(output, ensure_ascii=False))


if __name__ == '__main__':
    main()
