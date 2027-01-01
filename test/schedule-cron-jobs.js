'use strict';

const test = require('tape');
const sinon = require('sinon');
const schedule = require('..');
const { runAtDate } = require('./utils/timerUtils')

test(".scheduleJob(cron_expr, fn)", function (t) {
  let clock
  t.test("Setup", function (t) {
    clock = sinon.useFakeTimers()
    t.end()
  })

  t.test("Runs job every second", function (t) {
    t.plan(3);

    const timeout = 3 * 1000 + 150;

    const job = schedule.scheduleJob('* * * * * *', function () {
      t.ok(true);
    });

    setTimeout(function () {
      job.cancel();
      t.end();
    }, timeout);

    clock.tick(timeout);
  })

  t.test("Runs an unnamed cron job with its optional callback", function (t) {
    const method = sinon.spy();
    const callback = sinon.spy();
    const job = schedule.scheduleJob('* * * * * *', method, callback);

    clock.tick(2000);

    t.equal(method.callCount, 2);
    t.ok(method.calledWith(sinon.match.date));
    t.equal(callback.callCount, 2);
    schedule.cancelJob(job);
    t.end();
  })

  t.test('Failed anonymous cron jobs leave the registry unchanged', function (t) {
    const method = function () {};
    const callback = function () {};
    const spec = 'invalid cron';
    const existing = schedule.scheduleJob(spec, '* * * * * *', method);
    const before = Object.keys(schedule.scheduledJobs);

    t.equal(schedule.scheduleJob(spec, method, callback), null);
    t.equal(schedule.scheduleJob(spec, method, callback), null);
    t.equal(schedule.scheduleJob(spec, method), null);
    t.deepEqual(Object.keys(schedule.scheduledJobs), before);
    t.equal(schedule.scheduledJobs[spec], existing);
    existing.cancel();
    t.end();
  })

  t.test("Runs a named cron job without an optional callback", function (t) {
    const method = sinon.spy();
    const job = schedule.scheduleJob('named cron job', '* * * * * *', method);

    clock.tick(1000);

    t.equal(job.name, 'named cron job');
    t.equal(method.callCount, 1);
    job.cancel();
    t.end();
  })

  t.test("Runs job every minute", function (t) {
    t.plan(3);

    const timeout = 3 * 60 * 1000 + 150;

    const job = schedule.scheduleJob('0 * * * * *', function () {
      t.ok(true);
    });

    setTimeout(function () {
      job.cancel();
      t.end();
    }, timeout);

    clock.tick(timeout);
  })

  t.test("Runs job every hour", function (t) {
    t.plan(3);

    const timeout = 3 * 60 * 60 * 1000 + 150;

    const job = schedule.scheduleJob('0 0 * * * *', function () {
      t.ok(true);
    });

    setTimeout(function () {
      job.cancel();
      t.end();
    }, timeout);

    clock.tick(timeout);
  })

  t.test("Runs job every day", function (t) {
    t.plan(3);

    const timeout = 3 * 24 * 60 * 60 * 1000 + 150;

    const job = schedule.scheduleJob('0 0 0 * * *', function () {
      t.ok(true);
    });

    setTimeout(function () {
      job.cancel();
      t.end();
    }, timeout);

    clock.tick(timeout);
  })

  t.test("Runs job every week", function (t) {
    t.plan(3);

    const timeout = 3 * 7 * 24 * 60 * 60 * 1000 + 150;

    const job = schedule.scheduleJob('0 0 0 * * 1', function () {
      t.ok(true);
    });

    setTimeout(function () {
      job.cancel();
      t.end();
    }, timeout);

    clock.tick(timeout);
  })

  t.test("Runs job every month", function (t) {
    t.plan(48);
    const clock = sinon.useFakeTimers()

    const timeout = 4 * 365.25 * 24 * 60 * 60 * 1000 + 150;

    const job = schedule.scheduleJob('0 0 0 1 * *', function () {
      t.ok(true);
    });

    runAtDate(new Date(timeout), function () {
      job.cancel();
      t.end();
    })

    clock.tick(timeout);
  })

  t.test("Runs job every year", function (t) {
    t.plan(4);
    const clock = sinon.useFakeTimers()

    const timeout = 4 * 365.25 * 24 * 60 * 60 * 1000 + 150;

    const job = schedule.scheduleJob('0 0 0 1 1 *', function () {
      t.ok(true);
    });

    runAtDate(new Date(timeout), function () {
      job.cancel();
      t.end();
    })

    clock.tick(timeout);
  })

  t.test("Restore", function (t) {
    clock.restore();
    t.end()
  })
})

