import { appendFileSync } from 'node:fs';
import path from 'node:path';
import { writeJSON } from './paths.mjs';

const entry = (t) => ({ id: t.id, title: t.title, titlePath: t.titlePath(),
  file: path.basename(t.location.file), mandatory: true });

export default class RegistryReporter {
  onBegin(config, suite) {
    writeJSON(process.env.QA_REC_INVENTORY, suite.allTests().map(entry));
  }
  emit(event) {
    if (process.env.QA_REC_EVENTS)
      appendFileSync(process.env.QA_REC_EVENTS, JSON.stringify(event) + '\n');
  }
  onTestBegin(test, result) {
    this.emit({ type: 'testBegin', id: test.id, retry: result.retry, time: new Date().toISOString() });
  }
  onTestEnd(test, result) {
    this.emit({ type: 'testEnd', id: test.id, status: result.status, retry: result.retry,
      duration: result.duration, annotations: test.annotations.map((a) => ({ type: a.type, description: a.description })),
      errors: result.errors.map((e) => ({ message: e.message })), time: new Date().toISOString() });
  }
  onError(error) { this.emit({ type: 'infrastructureError', message: error.message }); }
  onEnd(result) { this.emit({ type: 'runEnd', status: result.status }); }
}
