
'use strict';

const test = require('tape');
const sinon = require('sinon');
const schedule = require('..');

// 12:30:15 pm Thursday 29 April 2010 in the timezone this code is being run in
const base = new Date(2010, 3, 29, 12, 30, 15, 0);

test("Recurrence rule", function (t) {
  let clock
  t.test("Setup", function (t) {
    clock = sinon.useFakeTimers();
    t.end()
  })

  t.test("#nextInvocationDate(Date)", function (t) {
    t.test("next second", function(test) {
      const rule = new schedule.RecurrenceRule();
      rule.second = null;

      const next = rule.nextInvocationDate(base);

      test.deepEqual(new Date(2010, 3, 29, 12, 30, 16, 0), next);
      test.end();
    })

    t.test("next 25th second", function(test) {
      const rule = new schedule.RecurrenceRule();
      rule.second = 25;

      const next = rule.nextInvocationDate(base);

      test.deepEqual(new Date(2010, 3, 29, 12, 30, 25, 0), next);
      test.end();
    })

    t.test("next 5th second (minutes incremented)", function(test) {
      const rule = new schedule.RecurrenceRule();
      rule.second = 5;

      const next = rule.nextInvocationDate(base);

      test.deepEqual(new Date(2010, 3, 29, 12, 31, 5, 0), next);
      test.end();
    })

    t.test("next 40th minute", function(test) {
      const rule = new schedule.RecurrenceRule();
      rule.minute = 40;

      const next = rule.nextInvocationDate(base);

      test.deepEqual(new Date(2010, 3, 29, 12, 40, 0, 0), next);
      test.end();
    })

    t.test("next 1st minute (hours incremented)", function(test) {
      const rule = new schedule.RecurrenceRule();
      rule.minute = 1;

      const next = rule.nextInvocationDate(base);

      test.deepEqual(new Date(2010, 3, 29, 13, 1, 0, 0), next);
      test.end();
    })

    t.test("next 23rd hour", function(test) {
      const rule = new schedule.RecurrenceRule();
      rule.hour = 23;

      const next = rule.nextInvocationDate(base);

      test.deepEqual(new Date(2010, 3, 29, 23, 0, 0, 0), next);
      test.end();
    })

    t.test("next 3rd hour (days incremented)", function(test) {
      const rule = new schedule.RecurrenceRule();
      rule.hour = 3;

      const next = rule.nextInvocationDate(base);

      test.deepEqual(new Date(2010, 3, 30, 3, 0, 0, 0), next);
      test.end();
    })

    t.test("next Friday", function(test) {
      const rule = new schedule.RecurrenceRule();
      rule.dayOfWeek = 5;

      const next = rule.nextInvocationDate(base);

      test.deepEqual(new Date(2010, 3, 30, 0, 0, 0, 0), next);
      test.end();
    })

    t.test("next Monday (months incremented)", function(test) {
      const rule = new schedule.RecurrenceRule();
      rule.dayOfWeek = 1;

      const next = rule.nextInvocationDate(base);

      test.deepEqual(new Date(2010, 4, 3, 0, 0, 0, 0), next);
      test.end();
    })

    t.test("next 30th date", function(test) {
      const rule = new schedule.RecurrenceRule();
      rule.date = 30;

      const next = rule.nextInvocationDate(base);

      test.deepEqual(new Date(2010, 3, 30, 0, 0, 0, 0), next);
      test.end();
    })

    t.test("next 5th date (months incremented)", function(test) {
      const rule = new schedule.RecurrenceRule();
      rule.date = 5;

      const next = rule.nextInvocationDate(base);

      test.deepEqual(new Date(2010, 4, 5, 0, 0, 0, 0), next);
      test.end();
    })

    t.test("next October", function(test) {
      const rule = new schedule.RecurrenceRule();
      rule.month = 9;

      const next = rule.nextInvocationDate(base);

      test.deepEqual(new Date(2010, 9, 1, 0, 0, 0, 0), next);
      test.end();
    })

    t.test("next February (years incremented)", function(test) {
      const rule = new schedule.RecurrenceRule();
      rule.month = 1;

      const next = rule.nextInvocationDate(base);

      test.deepEqual(new Date(2011, 1, 1, 0, 0, 0, 0), next);
      test.end();
    })

    t.test("in the year 2040", function(test) {
      const rule = new schedule.RecurrenceRule();
      rule.year = 2040;

      const next = rule.nextInvocationDate(base);

      test.deepEqual(new Date(2040, 0, 1, 0, 0, 0, 0), next);
      test.end();
    })

    t.test("using past year", function(test) {
      const rule = new schedule.RecurrenceRule();
      rule.year = 2000;

      const next = rule.nextInvocationDate(base);

      test.equal(null, next);
      test.end();
    })

    t.test("using mixed time components", function(test) {
      const rule = new schedule.RecurrenceRule();
      rule.second = 50;
      rule.minute = 5;
      rule.hour = 10;

      const next = rule.nextInvocationDate(base);

      test.deepEqual(new Date(2010, 3, 30, 10, 5, 50, 0), next);
      test.end();
    })
    /*
    "using date and dayOfWeek together", function(test) {
      const rule = new schedule.RecurrenceRule();
      rule.dayOfWeek = 4; // This is Thursday April 1st
      rule.date = 10;   // This is Saturday April 10th

      const next = rule.nextInvocationDate(base);

      test.deepEqual(new Date(2010, 3, 1, 0, 0, 0, 0), next);
      test.end();
    }*/

    t.test("returns null when no invocations left", function(test) {
      const rule = new schedule.RecurrenceRule();
      rule.year = 2000;

      const next = rule.nextInvocationDate(base);

      test.strictEqual(null, next);
      test.end();
    })

    t.test("specify span of components using Range", function(test) {
      const rule = new schedule.RecurrenceRule();
      rule.minute = new schedule.Range(4, 6);

      let next;

      next = rule.nextInvocationDate(base);
      test.deepEqual(new Date(2010, 3, 29, 13, 4, 0, 0), next);

      next = rule.nextInvocationDate(next);
      test.deepEqual(new Date(2010, 3, 29, 13, 5, 0, 0), next);

      next = rule.nextInvocationDate(next);
      test.deepEqual(new Date(2010, 3, 29, 13, 6, 0, 0), next);

      next = rule.nextInvocationDate(next);
      test.deepEqual(new Date(2010, 3, 29, 14, 4, 0, 0), next);

      test.end();
    })

    t.test("specify intervals within span of components using Range with step", function(test) {
      const rule = new schedule.RecurrenceRule();
      rule.minute = new schedule.Range(4, 8, 2);

      let next;

      next = rule.nextInvocationDate(base);
      test.deepEqual(new Date(2010, 3, 29, 13, 4, 0, 0), next);

      next = rule.nextInvocationDate(next);
      test.deepEqual(new Date(2010, 3, 29, 13, 6, 0, 0), next);

      /* Should Range stay inclusive on both ends when step > 1
      next = rule.nextInvocationDate(next);
      test.deepEqual(new Date(2010, 3, 29, 13, 8, 0, 0), next);
      */

      next = rule.nextInvocationDate(next);
      test.deepEqual(new Date(2010, 3, 29, 14, 4, 0, 0), next);

      test.end();
    })

    t.test("specify span and explicit components using Array of Ranges and Numbers", function(test) {
      const rule = new schedule.RecurrenceRule();
      rule.minute = [2, new schedule.Range(4, 6)];

      let next;

      next = rule.nextInvocationDate(base);
      test.deepEqual(new Date(2010, 3, 29, 13, 2, 0, 0), next);

      next = rule.nextInvocationDate(next);
      test.deepEqual(new Date(2010, 3, 29, 13, 4, 0, 0), next);

      next = rule.nextInvocationDate(next);
      test.deepEqual(new Date(2010, 3, 29, 13, 5, 0, 0), next);

      next = rule.nextInvocationDate(next);
      test.deepEqual(new Date(2010, 3, 29, 13, 6, 0, 0), next);

      next = rule.nextInvocationDate(next);
      test.deepEqual(new Date(2010, 3, 29, 14, 2, 0, 0), next);

      test.end();
    })

    t.test("From 31th May schedule the 1st of every June", function(test) {
      const rule = new schedule.RecurrenceRule();
      rule.second = 0;
      rule.minute = 0;
      rule.hour = 0;
      rule.date = 1;
      rule.month = 5;

      let next;
      const base1 = new Date(2010, 4, 31, 12, 30, 15, 0);

      next = rule.nextInvocationDate(base1);
      test.deepEqual(new Date(2010, 5, 1, 0, 0, 0, 0), next);

      next = rule.nextInvocationDate(next);
      test.deepEqual(new Date(2011, 5, 1, 0, 0, 0, 0), next);

      test.end();
    })

    t.test("With the year set should not loop indefinetely", function(test) {
      const rule = new schedule.RecurrenceRule();
      rule.second = 0;
      rule.minute = 0;
      rule.hour = 0;
      rule.date = 1;
      rule.month = 5;
      rule.year = 2010;

      let next;
      const base1 = new Date(2010, 4, 31, 12, 30, 15, 0);

      next = rule.nextInvocationDate(base1);
      test.deepEqual(new Date(2010, 5, 1, 0, 0, 0, 0), next);

      next = rule.nextInvocationDate(next);
      test.equal(next, null);

      test.end();
    })

    t.test("using rule with string properties", function(test) {
      const rule = new schedule.RecurrenceRule();
      rule.second = '50';
      rule.minute = '5';
      rule.hour = '10';
      const next = rule.nextInvocationDate(base);
      test.deepEqual(new Date(2010, 3, 30, 10, 5, 50, 0), next);
      test.end();
    })

    t.test("nextInvocationDate on an invalid month should return null", function(test) {
      const rule = new schedule.RecurrenceRule();
      rule.month = 12;
      const next = rule.nextInvocationDate();
      test.equal(next, null);

      const rule2 = new schedule.RecurrenceRule();
      rule2.month = 'asdfasdf';
      const next2 = rule2.nextInvocationDate(next);
      test.equal(next2, null);

      test.end();
    })

    t.test("nextInvocationDate on an invalid second should return null", function(test) {
      const rule = new schedule.RecurrenceRule();
      rule.second = 60;
      const next = rule.nextInvocationDate();
      test.equal(next, null);

      const rule2 = new schedule.RecurrenceRule();
      rule2.second = 'asdfasdf';
      const next2 = rule2.nextInvocationDate();
      test.equal(next2, null);

      test.end();
    })

    t.test("nextInvocationDate on an invalid hour should return null", function(test) {
      const rule = new schedule.RecurrenceRule();
      rule.hour = 24;
      const next = rule.nextInvocationDate();
      test.equal(next, null);

      const rule2 = new schedule.RecurrenceRule();
      rule2.hour = 'asdfasdf';
      const next2 = rule2.nextInvocationDate();
      test.equal(next2, null);

      test.end();
    })

    t.test("nextInvocationDate on an invalid date should return null", function(test) {
      const rule = new schedule.RecurrenceRule();
      rule.date = 90;
      const next = rule.nextInvocationDate();
      test.equal(next, null);

      // Test February
      const rule2 = new schedule.RecurrenceRule();
      rule2.month = 1;
      rule2.date = 30;
      const next2 = rule2.nextInvocationDate();
      test.equal(next2, null);

      const rule3 = new schedule.RecurrenceRule();
      rule3.date = 'asdfasdf';
      const next3 = rule3.nextInvocationDate();
      test.equal(next3, null);

      test.end();
    })

    t.test("nextInvocationDate on an invalid dayOfWeek should return null", function(test) {
      const rule = new schedule.RecurrenceRule();
      rule.dayOfWeek = 90;
      const next = rule.nextInvocationDate();
      test.equal(next, null);

      const rule2 = new schedule.RecurrenceRule();
      rule2.dayOfWeek = 'asdfasdf';
      const next2 = rule.nextInvocationDate();
      test.equal(next2, null);

      test.end();
    })
  })

  t.test("daily rule runs once when clocks go back (DST)", function(test) {
    const rule = new schedule.RecurrenceRule();
    rule.hour = 2;
    rule.minute = 0;
    rule.tz = 'Europe/Berlin';

    let next = rule.nextInvocationDate(new Date('2027-10-30T12:00:00Z'));
    test.deepEqual(next, new Date('2027-10-31T00:00:00Z'));
    next = rule.nextInvocationDate(next);
    test.deepEqual(next, new Date('2027-11-01T01:00:00Z'));
    test.end();
  })

  t.test("daily rule runs shifted when clocks go forward (DST)", function(test) {
    const rule = new schedule.RecurrenceRule();
    rule.hour = 2;
    rule.minute = 0;
    rule.tz = 'Europe/Berlin';

    let next = rule.nextInvocationDate(new Date('2027-03-27T12:00:00Z'));
    test.deepEqual(next, new Date('2027-03-28T01:00:00Z'));
    next = rule.nextInvocationDate(next);
    test.deepEqual(next, new Date('2027-03-29T00:00:00Z'));
    test.end();
  })

  t.test("daily rule at fractional DST gap end is not shifted (Chatham)", function(test) {
    const rule = new schedule.RecurrenceRule();
    rule.hour = 3;
    rule.minute = 45;
    rule.tz = 'Pacific/Chatham';

    // 2027-09-26 clocks jump 02:45 -> 03:45, so 03:45 exists.
    let next = rule.nextInvocationDate(new Date('2027-09-25T00:00:00Z'));
    test.deepEqual(next, new Date('2027-09-25T14:00:00Z'));
    next = rule.nextInvocationDate(next);
    test.deepEqual(next, new Date('2027-09-26T14:00:00Z'));
    test.end();
  })

  t.test("daily rule at fractional DST gap end is not skipped (Lord Howe)", function(test) {
    const rule = new schedule.RecurrenceRule();
    rule.hour = 2;
    rule.minute = 30;
    rule.tz = 'Australia/Lord_Howe';

    // 2027-10-03 clocks jump 02:00 -> 02:30, so 02:30 exists; base is
    // 01:59:59 local, one second before the transition.
    let next = rule.nextInvocationDate(new Date('2027-10-02T15:29:59Z'));
    test.deepEqual(next, new Date('2027-10-02T15:30:00Z'));
    next = rule.nextInvocationDate(next);
    test.deepEqual(next, new Date('2027-10-03T15:30:00Z'));
    test.end();
  })

  t.test("daily rule inside fractional DST gap shifts past it (Lord Howe)", function(test) {
    const rule = new schedule.RecurrenceRule();
    rule.hour = 2;
    rule.minute = 15;
    rule.tz = 'Australia/Lord_Howe';

    let next = rule.nextInvocationDate(new Date('2027-10-02T00:00:00Z'));
    test.deepEqual(next, new Date('2027-10-02T15:45:00Z'));
    next = rule.nextInvocationDate(next);
    test.deepEqual(next, new Date('2027-10-03T15:15:00Z'));
    test.end();
  })

  t.test("Restore", function (t) {
    clock.restore();
    t.end()
  })
})
