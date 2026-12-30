'use strict';

const test = require('tape');
const sinon = require('sinon');
const CronDate = require('cron-parser/lib/date');
const schedule = require('..');

function scheduleAt(time) {
  return schedule.scheduleJob(new Date(time), function() {});
}

test('Jobs run in date order, newest first on ties', function(t) {
  const clock = sinon.useFakeTimers();
  const calls = [];
  function at(time, name) {
    return schedule.scheduleJob(new Date(time), () => calls.push(name));
  }

  at(2000, 'older');
  at(2000, 'newer');
  at(3000, 'last');
  const moved = at(500, 'moved');
  const recurring = schedule.scheduleJob({ second: null }, () => calls.push('tick'));
  moved.reschedule(new Date(2000));
  at(750, 'canceled').cancel();

  clock.tick(1500);
  t.deepEqual(calls, ['tick']);
  clock.tick(1000);
  recurring.cancel();
  t.deepEqual(calls, ['tick', 'tick', 'moved', 'newer', 'older']);
  clock.tick(1000);
  t.deepEqual(calls, ['tick', 'tick', 'moved', 'newer', 'older', 'last']);
  clock.restore();
  t.end();
});

test('Canceling a job with a changed fire date preserves the timing of other jobs', function(t) {
  const clock = sinon.useFakeTimers();
  const calls = [];
  function at(time) {
    return schedule.scheduleJob(new Date(time), () => calls.push(Date.now()));
  }

  const jobs = Array.from({ length: 7 }, (_, i) => at((i + 1) * 1000));
  const date = jobs[3].nextInvocation();
  date.setMinutes(date.getMinutes() + 1);
  at(6500);
  at(4500);

  clock.tick(4750);
  jobs[3].cancel();
  clock.tick(2250);
  t.deepEqual(calls, [1000, 2000, 3000, 4500, 5000, 6000, 6500, 7000]);
  clock.restore();
  t.end();
});

test('Inserts an early job after a live date moves out of order', function(t) {
  const clock = sinon.useFakeTimers();
  const jobs = Array.from({ length: 7 }, (_, i) => scheduleAt((i + 1) * 1000));
  jobs[2].nextInvocation().setSeconds(0);
  scheduleAt(1500);
  const early = scheduleAt(500);
  jobs.slice(0, 3).forEach(job => job.cancel());

  clock.tick(500);
  t.equal(early.triggeredJobs(), 1);
  clock.tick(7000);
  clock.restore();
  t.end();
});

test('Handles a fire date changed through pendingInvocations', function(t) {
  const clock = sinon.useFakeTimers();
  const jobs = [8500, 9500, 9500, 1500, 10000, 9500].map(scheduleAt);
  const date = jobs[5].pendingInvocations[0].fireDate;
  date.setSeconds(1);
  date.setMilliseconds(0);
  scheduleAt(10000);
  scheduleAt(5500);
  const early = scheduleAt(2500);
  jobs[0].cancel();

  clock.tick(2500);
  t.equal(early.triggeredJobs(), 1);
  clock.tick(8000);
  clock.restore();
  t.end();
});

test('Does not reread the incoming fire date for every matching job', function(t) {
  const clock = sinon.useFakeTimers();
  const jobs = Array.from({ length: 128 }, () => scheduleAt(2000));
  const reads = sinon.spy(CronDate.prototype, 'getTime');
  try {
    const job = scheduleAt(2000);
    jobs.push(job);
    const incoming = job.nextInvocation();
    const count = reads.thisValues.filter(value => value === incoming).length;
    t.ok(count < 8, 'Read the incoming date ' + count + ' times');
  } finally {
    reads.restore();
    jobs.forEach(job => job.cancel());
    clock.restore();
  }
  t.end();
});
