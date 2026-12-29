
'use strict';

const test = require('tape');
const sinon = require('sinon');
const schedule = require('..');
const { _invocations } = require('../lib/Invocation')
const { scheduledJobs } = require('../lib/Job')

test("Convenience method", function (t) {
  let clock
  t.test("Setup", function (t) {
    clock = sinon.useFakeTimers();
    t.end()
  })

  t.test(".scheduleJob", function(t) {
    t.test("Returns Job instance", function (test) {
      const job = schedule.scheduleJob(new Date(Date.now() + 1000), function () {
      });

      test.ok(job instanceof schedule.Job);

      job.cancel();
      test.end();
    });

    t.test("Returns null if fewer than 2 arguments are passed", function (test) {
      test.plan(1);

      const fn = function() {
        return schedule.scheduleJob(function() {});
      };

      test.throws(fn, RangeError);

      test.end();
    });

    t.test("Returns null if the method argument is not a function", function (test) {
      test.plan(1);

      const fn = function() {
        return schedule.scheduleJob(new Date(Date.now() + 1000), {});
      };

      test.throws(fn, RangeError);

      test.end();
    });
  });

  t.test(".scheduleJob(Date, fn)", function(t) {
    t.test("Runs job once at some date and does not cause a leak", function(test) {
      test.plan(3);

      schedule.scheduleJob(new Date(Date.now() + 3000), function() {
        test.ok(true);
      });

      setTimeout(function() {
        test.equal(_invocations.length, 0)
        test.equal(Object.keys(scheduledJobs).length, 0)
        test.end();
      }, 3250);

      clock.tick(3250);
    })

    t.test("Job doesn't emit initial 'scheduled' event", function(test) {
      const job = schedule.scheduleJob(new Date(Date.now() + 1000), function () {
      });

      job.on('scheduled', function() {
        test.ok(false);
      });

      setTimeout(function() {
        test.end();
      }, 1250);

      clock.tick(1250);
    })

    t.test("Won't run job if scheduled in the past", function(test) {
      test.plan(1);
      const job = schedule.scheduleJob(new Date(Date.now() - 3000), function () {
        test.ok(false);
      });

      test.equal(job, null);

      setTimeout(function() {
        test.end();
      }, 1000);

      clock.tick(1000);
    })
  })

  t.test(".scheduleJob(RecurrenceRule, fn)", function(t) {
    t.test("Runs job at interval based on recur rule, repeating indefinitely", function(test) {
      test.plan(3);

      const rule = new schedule.RecurrenceRule();
      rule.second = null; // fire every second

      const job = schedule.scheduleJob(rule, function () {
        test.ok(true);
      });

      setTimeout(function() {
        job.cancel();
        test.end();
      }, 3250);

      clock.tick(3250);
    })

    t.test("Job doesn't emit initial 'scheduled' event", function(test) {
      /*
        * If this was Job#schedule it'd fire 4 times.
        */
      test.plan(3);

      const rule = new schedule.RecurrenceRule();
      rule.second = null; // fire every second

      const job = new schedule.scheduleJob(rule, function () {
      });

      job.on('scheduled', function() {
        test.ok(true);
      });

      setTimeout(function() {
        job.cancel();
        test.end();
      }, 3250);

      clock.tick(3250);
    })

    t.test("Doesn't invoke job if recur rule schedules it in the past", function(test) {
      test.plan(1);
      const rule = new schedule.RecurrenceRule();
      rule.year = 1960;

      const job = schedule.scheduleJob(rule, function () {
        test.ok(false);
      });

      test.equal(job, null);

      setTimeout(function() {
        test.end();
      }, 1000);

      clock.tick(1000);
    })
  })

  t.test(".scheduleJob({...}, fn)", function(t) {
    t.test("Runs job at interval based on object, repeating indefinitely", function(test) {
      test.plan(3);

      const job = new schedule.scheduleJob({
        second: null // Fire every second
      }, function () {
        test.ok(true);
      });

      setTimeout(function() {
        job.cancel();
        test.end();
      }, 3250);

      clock.tick(3250);
    })

    t.test("Job doesn't emit initial 'scheduled' event", function(test) {
      /*
        * With Job#schedule this would be 3:
        *  scheduled at time 0
        *  scheduled at time 1000
        *  scheduled at time 2000
        */
      test.plan(2);

      const job = schedule.scheduleJob({
        second: null // fire every second
      }, function () {
      });

      job.on('scheduled', function() {
        test.ok(true);
      });

      setTimeout(function() {
        job.cancel();
        test.end();
      }, 2250);

      clock.tick(2250);
    })

    t.test("Doesn't invoke job if object schedules it in the past", function(test) {
      test.plan(1);

      const job = schedule.scheduleJob({
        year: 1960
      }, function () {
        test.ok(false);
      });

      test.equal(job, null);

      setTimeout(function() {
        test.end();
      }, 1000);

      clock.tick(1000);
    })
  })

  t.test(".scheduleJob({...}, {...}, fn)", function(t) {
    t.test("Callback called for each job if callback is provided", function(test) {
      test.plan(3);

      const job = new schedule.scheduleJob({
        second: null // Fire every second
      }, function () {
      }, function () {
        test.ok(true);
      });

      setTimeout(function() {
        job.cancel();
        test.end();
      }, 3250);

      clock.tick(3250);
    })
  })

  t.test(".rescheduleJob(job, {...})", function(t) {
    t.test("A rejected date leaves the recurring job running and registered", function(test) {
      const run = sinon.spy();
      const canceled = sinon.spy();
      const job = schedule.scheduleJob({ second: null }, run);
      job.on("canceled", canceled);
      const next = job.nextInvocation();

      test.equal(schedule.rescheduleJob(job.name, new Date(Date.now() - 1)), null);
      test.equal(job.nextInvocation(), next);
      test.equal(canceled.callCount, 0);
      clock.tick(2000);
      test.equal(run.callCount, 2);
      test.equal(scheduledJobs[job.name], job);
      job.cancel();
      clock.tick(1000);
      test.equal(run.callCount, 2);
      test.end();
    });

    t.test("A rule with no future occurrence keeps the original one-off timer", function(test) {
      const run = sinon.spy();
      const job = schedule.scheduleJob(new Date(Date.now() + 1000), run);
      const past = new Date(Date.now() - 1);

      test.equal(job.reschedule({ rule: { second: null }, end: past }), false);
      clock.tick(1000);
      test.equal(run.callCount, 1);
      test.equal(job.nextInvocation(), null);
      test.equal(scheduledJobs[job.name], undefined);
      job.cancel();
      test.end();
    });

    t.test("A rejected timezone change cannot shift later occurrences of a reused rule", function(test) {
      const rule = new schedule.RecurrenceRule();
      rule.tz = "UTC";
      rule.hour = 12;
      rule.minute = 0;
      rule.second = 0;
      const job = schedule.scheduleJob(rule, function () {});
      const first = job.nextInvocation().getTime();

      test.equal(job.reschedule({
        rule: rule,
        tz: "Asia/Tokyo",
        end: new Date(Date.now() - 1)
      }), false);
      test.equal(rule.tz, "UTC");
      clock.tick(first - Date.now());
      const next = job.nextInvocation();
      test.equal(next && next.getTime(), first + 24 * 60 * 60 * 1000);
      job.cancel();
      test.end();
    });

    t.test("Replacing a one-off date with a cron rule keeps the job registered", function(test) {
      const run = sinon.spy();
      const job = schedule.scheduleJob(new Date(Date.now() + 500), run);

      test.equal(job.reschedule("* * * * * *"), true);
      clock.tick(2000);
      test.equal(run.callCount, 2);
      test.equal(scheduledJobs[job.name], job);
      job.cancel();
      test.end();
    });

    t.test("A successful replacement cancels before announcing the new date", function(test) {
      const run = sinon.spy();
      const events = [];
      const job = schedule.scheduleJob(new Date(Date.now() + 1000), run);
      job.on("canceled", () => events.push("canceled"));
      job.on("scheduled", () => events.push("scheduled"));

      test.equal(job.reschedule(new Date(Date.now() + 2000)), true);
      test.deepEqual(events, ["canceled", "scheduled"]);
      clock.tick(1000);
      test.equal(run.callCount, 0);
      clock.tick(1000);
      test.equal(run.callCount, 1);
      test.end();
    });

    t.test("Reschedule jobs from object based to object based", function(test) {
      test.plan(3);

      const job = new schedule.scheduleJob({
        second: null
      }, function () {
        test.ok(true);
      });

      setTimeout(function() {
        schedule.rescheduleJob(job, {
          minute: null
        });
      }, 3250);

      setTimeout(function() {
        job.cancel();
        test.end();
      }, 5000);

      clock.tick(5000);
    })

    t.test("Reschedule jobs from every minutes to every second", function(test) {
      test.plan(3);

      const timeout = 60 * 1000;

      const job = new schedule.scheduleJob({
        minute: null
      }, function () {
        test.ok(true);
      });

      setTimeout(function() {
        schedule.rescheduleJob(job, {
          second: null
        });
      }, timeout);

      setTimeout(function() {
        job.cancel();
        test.end();
      }, timeout + 2250);

      clock.tick(timeout + 2250);
    })
  })

  t.test(".rescheduleJob(job, Date)", function(t) {
    t.test("Reschedule jobs from Date to Date", function(test) {
      test.plan(1);

      const job = new schedule.scheduleJob(new Date(Date.now() + 3000), function () {
        test.ok(true);
      });

      setTimeout(function() {
        schedule.rescheduleJob(job, new Date(Date.now() + 5000));
      }, 1000);

      setTimeout(function() {
        test.end();
      }, 6150);

      clock.tick(6150);
    })

    t.test("Reschedule jobs that has been executed", function(test) {
      test.plan(2);

      const job = new schedule.scheduleJob(new Date(Date.now() + 1000), function () {
        test.ok(true);
      });

      setTimeout(function() {
        schedule.rescheduleJob(job, new Date(Date.now() + 2000));
      }, 2000);

      setTimeout(function() {
        test.end();
      }, 5150);

      clock.tick(5150);
    })
  })

  t.test(".rescheduleJob(job, RecurrenceRule)", function(t) {
    t.test("Reschedule jobs from RecurrenceRule to RecurrenceRule", function (test) {
      test.plan(3);

      const timeout = 60 * 1000;

      const rule = new schedule.RecurrenceRule();
      rule.second = null; // fire every second

      const job = schedule.scheduleJob(rule, function () {
        test.ok(true);
      });

      const newRule = new schedule.RecurrenceRule();
      newRule.minute = null;

      setTimeout(function () {
        schedule.rescheduleJob(job, newRule);
      }, 2250);

      setTimeout(function () {
        job.cancel();
        test.end();
      }, timeout + 2250);

      clock.tick(timeout + 2250);
    })

    t.test("Reschedule jobs from RecurrenceRule to Date", function (test) {
      test.plan(3);

      const rule = new schedule.RecurrenceRule();
      rule.second = null; // fire every second

      const job = schedule.scheduleJob(rule, function () {
        test.ok(true);
      });

      setTimeout(function () {
        schedule.rescheduleJob(job, new Date(Date.now() + 2000));
      }, 2150);

      setTimeout(function () {
        test.end();
      }, 4250);

      clock.tick(4250);
    })

    t.test("Reschedule jobs from RecurrenceRule to {...}", function (test) {
      test.plan(3);

      const timeout = 60 * 1000;

      const rule = new schedule.RecurrenceRule();
      rule.second = null; // fire every second

      const job = schedule.scheduleJob(rule, function () {
        test.ok(true);
      });

      setTimeout(function () {
        schedule.rescheduleJob(job, {
          minute: null
        });
      }, 2150);

      setTimeout(function () {
        job.cancel();
        test.end();
      }, timeout + 2150);

      clock.tick(timeout + 2150);
    })

    t.test("Reschedule jobs that is not available", function (test) {
      test.plan(4);
      clock = sinon.useFakeTimers();

      const rule = new schedule.RecurrenceRule();
      rule.second = null; // fire every second

      const job = schedule.scheduleJob(rule, function () {
        test.ok(true);
      });

      setTimeout(function () {
        schedule.rescheduleJob(null, new Date(Date.now() + 2000));
      }, 2150);

      setTimeout(function () {
        job.cancel();
        test.end();
      }, 4250);

      clock.tick(4250);
    })
  })

  t.test('.rescheduleJob("job name", {...})', function(t) {
    t.test("Reschedule jobs from object based to object based", function(test) {
      test.plan(3);

      const job = new schedule.scheduleJob({
        second: null
      }, function () {
        test.ok(true);
      });

      setTimeout(function() {
        schedule.rescheduleJob(job.name, {
          minute: null
        });
      }, 3250);

      setTimeout(function() {
        job.cancel();
        test.end();
      }, 5000);

      clock.tick(5000);
    })

    t.test("Reschedule jobs from every minutes to every second", function(test) {
      test.plan(3);

      const timeout = 60 * 1000;

      const job = new schedule.scheduleJob({
        minute: null
      }, function () {
        test.ok(true);
      });

      setTimeout(function() {
        schedule.rescheduleJob(job.name, {
          second: null
        });
      }, timeout);

      setTimeout(function() {
        job.cancel();
        test.end();
      }, timeout + 2250);

      clock.tick(timeout + 2250);
    })
  })
  t.test('.rescheduleJob("job name", Date)', function(t) {
    t.test("Reschedule jobs from Date to Date", function(test) {
      test.plan(1);

      const job = new schedule.scheduleJob(new Date(Date.now() + 3000), function () {
        test.ok(true);
      });

      setTimeout(function() {
        schedule.rescheduleJob(job.name, new Date(Date.now() + 5000));
      }, 1000);

      setTimeout(function() {
        test.end();
      }, 6150);

      clock.tick(6150);
    })
    t.test("Rescheduling one-off job that has been executed by name throws an error", function(test) {
      test.plan(2);

      const job = new schedule.scheduleJob(new Date(Date.now() + 1000), function () {
        test.ok(true);
      });

      setTimeout(function() {
        test.throws(function() {
          schedule.rescheduleJob(job.name, new Date(Date.now() + 2000));
        }, /Error: Cannot reschedule one-off job by name, pass job reference instead/)
      }, 2000);

      setTimeout(function() {
        test.end();
      }, 5150);

      clock.tick(5150);
    })
  })
  t.test('.rescheduleJob("job name", RecurrenceRule)', function(t) {
    t.test("Reschedule jobs from RecurrenceRule to RecurrenceRule", function(test) {
      test.plan(3);
      clock = sinon.useFakeTimers();

      const timeout = 60 * 1000;

      const rule = new schedule.RecurrenceRule();
      rule.second = null; // fire every second

      const job = schedule.scheduleJob(rule, function () {
        test.ok(true);
      });

      const newRule = new schedule.RecurrenceRule();
      newRule.minute = null;

      setTimeout(function() {
        schedule.rescheduleJob(job.name, newRule);
      }, 2250);

      setTimeout(function() {
        job.cancel();
        test.end();
      }, timeout + 2250);

      clock.tick(timeout + 2250);
    })

    t.test("Reschedule jobs from RecurrenceRule to Date", function(test) {
      test.plan(3);

      const rule = new schedule.RecurrenceRule();
      rule.second = null; // fire every second

      const job = schedule.scheduleJob(rule, function () {
        test.ok(true);
      });

      setTimeout(function() {
        schedule.rescheduleJob(job.name, new Date(Date.now() + 2000));
      }, 2150);

      setTimeout(function() {
        test.end();
      }, 4250);

      clock.tick(4250);
    })

    t.test("Reschedule jobs from RecurrenceRule to {...}", function(test) {
      test.plan(3);

      const timeout = 60 * 1000;

      const rule = new schedule.RecurrenceRule();
      rule.second = null; // fire every second

      const job = schedule.scheduleJob(rule, function () {
        test.ok(true);
      });

      setTimeout(function() {
        schedule.rescheduleJob(job.name, {
          minute: null
        });
      }, 2150);

      setTimeout(function() {
        job.cancel();
        test.end();
      }, timeout + 2150);

      clock.tick(timeout + 2150);
    })

    t.test("Reschedule jobs that does not exist", function(test) {
      test.plan(5);

      const rule = new schedule.RecurrenceRule();
      rule.second = null; // fire every second

      const job = schedule.scheduleJob(rule, function () {
        test.ok(true);
      });

      setTimeout(function() {
        test.throws(function() {
          schedule.rescheduleJob("Blah", new Date(Date.now() + 2000));
        }, /Error: Cannot reschedule one-off job by name, pass job reference instead/)
      }, 2150);

      setTimeout(function() {
        job.cancel();
        test.end();
      }, 4250);

      clock.tick(4250);
    })
  })

  t.test(".cancelJob(Job)", function(t) {
    t.test("Prevents all future invocations of Job passed in", function(test) {
      test.plan(2);
      clock = sinon.useFakeTimers();

      const job = schedule.scheduleJob({
        second: null
      }, function () {
        test.ok(true);
      });

      setTimeout(function() {
        schedule.cancelJob(job);
      }, 2250);

      setTimeout(function() {
        test.end();
      }, 3250);

      clock.tick(3250);
    })

    t.test("Can cancel Jobs scheduled with Job#schedule", function(test) {
      test.plan(2);
      clock = sinon.useFakeTimers();

      const job = new schedule.Job(function () {
        test.ok(true);
      });

      job.schedule({
        second: null
      });

      setTimeout(function() {
        schedule.cancelJob(job);
      }, 2250);

      setTimeout(function() {
        test.end();
      }, 3250);

      clock.tick(3250);
    })

    t.test("Job emits 'canceled' event", function(test) {
      test.plan(1);

      const job = schedule.scheduleJob({
        second: null
      }, function () {
      });

      job.on('canceled', function() {
        test.ok(true);
      });

      setTimeout(function() {
        schedule.cancelJob(job);
        test.end();
      }, 1250);

      clock.tick(1250);
    })
  })

  t.test('.cancelJob("job name")', function(t) {
    t.test("Prevents all future invocations of Job identified by name", function(test) {
      test.plan(2);

      const job = schedule.scheduleJob({
        second: null
      }, function () {
        test.ok(true);
      });

      setTimeout(function() {
        schedule.cancelJob(job.name);
      }, 2250);

      setTimeout(function() {
        test.end();
      }, 3250);

      clock.tick(3250);
    })
    /*
    "Can cancel Jobs scheduled with Job#schedule", function(test) {
      test.plan(2);

      const job = new schedule.Job(function() {
      test.ok(true);
      });

      job.schedule({
      second: null
      });

      setTimeout(function() {
      schedule.cancelJob(job.name);
      }, 2250);

      setTimeout(function() {
      test.end();
      }, 3250);
    },*/

    t.test("Job emits 'canceled' event", function(test) {
      test.plan(1);

      const job = schedule.scheduleJob({
        second: null
      }, function () {
      });

      job.on('canceled', function() {
        test.ok(true);
      });

      setTimeout(function() {
        schedule.cancelJob(job.name);
        test.end();
      }, 1250);

      clock.tick(1250);
    })

    t.test("Does nothing if no job found by that name", function(test) {
      test.plan(3);
      clock = sinon.useFakeTimers();

      const job = schedule.scheduleJob({
        second: null
      }, function () {
        test.ok(true);
      });

      setTimeout(function() {
        // This cancel should not affect anything
        schedule.cancelJob('blah');
      }, 2250);

      setTimeout(function() {
        job.cancel(); // prevent tests from hanging
        test.end();
      }, 3250);

      clock.tick(3250);
    })
  })

  t.test('.pendingInvocations()', function(t) {
    t.test("Retrieves pendingInvocations of the job", function(test) {
      const job = schedule.scheduleJob(new Date(Date.now() + 1000), function () {
      });

      test.ok(job instanceof schedule.Job);
      test.ok(job.pendingInvocations[0].job);

      job.cancel();
      test.end();
    })
  })

  t.test("Restore", function (t) {
    clock.restore();
    t.end()
  })
})
