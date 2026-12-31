'use strict';

const test = require('tape');
const schedule = require('..');
const sinon = require('sinon');

test('Graceful Shutdown', function (t) {
  t.test('pending when job running', function (test) {
    test.plan(2);
    const clock = sinon.useFakeTimers();
    const job = schedule.scheduleJob('* * * * * *', function () {
    });
    
    job.running = 1;
    schedule.gracefulShutdown().then(function() {
      test.ok(true);
    });

    job.running = 0;
    clock.tick(500);
    clock.restore();
    schedule.gracefulShutdown().then(function() {
      test.ok(true);
    });
  });
});

test('Graceful Shutdown waits for unregistered one-time jobs', function (t) {
  const clock = sinon.useFakeTimers();
  let resolveJob;
  let rejectJob;
  const first = schedule.scheduleJob(new Date(1000), () => new Promise(resolve => {
    resolveJob = resolve;
  }));
  const second = schedule.scheduleJob(new Date(1000), () => new Promise((resolve, reject) => {
    rejectJob = reject;
  }));
  second.on('error', err => t.equal(err.message, 'expected'));
  clock.tick(1002);
  t.notOk(schedule.scheduledJobs[first.name]);
  t.notOk(schedule.scheduledJobs[second.name]);

  let stopped = false;
  schedule.gracefulShutdown().then(() => { stopped = true; });
  clock.tickAsync(500).then(() => {
    t.notOk(stopped, 'both jobs are still running');
    resolveJob();
    return clock.tickAsync(500);
  }).then(() => {
    t.notOk(stopped, 'one job is still running');
    rejectJob(new Error('expected'));
    return clock.tickAsync(500);
  }).then(() => {
    t.ok(stopped, 'both jobs settled');
    clock.restore();
    t.end();
  }, err => {
    clock.restore();
    t.end(err);
  });
});
