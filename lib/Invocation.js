'use strict';

const lt = require('long-timeout')
const cronParser = require('cron-parser')
const CronDate = require('cron-parser/lib/date')
const sorted = require('sorted-array-functions')

const invocations = [];
let currentInvocation = null;

/* DoesntRecur rule */
const DoesntRecur = new RecurrenceRule();
DoesntRecur.recurs = false;

/* Invocation object */
function Invocation(job, fireDate, recurrenceRule, endDate) {
  this.job = job;
  this.fireDate = fireDate;
  this.endDate = endDate;
  this.recurrenceRule = recurrenceRule || DoesntRecur;

  this.timerID = null;
}

function sorter(a, b) {
  return (a.fireDate.getTime() - b.fireDate.getTime());
}

/* Range object */
function Range(start, end, step) {
  this.start = start || 0;
  this.end = end || 60;
  this.step = step || 1;
}

Range.prototype.contains = function(val) {
  if (this.step === null || this.step === 1) {
    return (val >= this.start && val <= this.end);
  } else {
    for (let i = this.start; i < this.end; i += this.step) {
      if (i === val) {
        return true;
      }
    }

    return false;
  }
};

/* RecurrenceRule object */
/*
  Interpreting each property:
  null - any value is valid
  number - fixed value
  Range - value must fall in range
  array - value must validate against any item in list

  NOTE: Cron months are 1-based, but RecurrenceRule months are 0-based.
*/
function RecurrenceRule(year, month, date, dayOfWeek, hour, minute, second) {
  this.recurs = true;

  this.year = (year == null) ? null : year;
  this.month = (month == null) ? null : month;
  this.date = (date == null) ? null : date;
  this.dayOfWeek = (dayOfWeek == null) ? null : dayOfWeek;
  this.hour = (hour == null) ? null : hour;
  this.minute = (minute == null) ? null : minute;
  this.second = (second == null) ? 0 : second;
}

RecurrenceRule.prototype.isValid = function() {
  function isValidType(num) {
    if (Array.isArray(num) || (num instanceof Array)) {
      return num.every(function(e) {
        return isValidType(e);
      });
    }
    return !(Number.isNaN(Number(num)) && !(num instanceof Range));
  }
  if (this.month !== null && (this.month < 0 || this.month > 11 || !isValidType(this.month))) {
    return false;
  }
  if (this.dayOfWeek !== null && (this.dayOfWeek < 0 || this.dayOfWeek > 6 || !isValidType(this.dayOfWeek))) {
    return false;
  }
  if (this.hour !== null && (this.hour < 0 || this.hour > 23 || !isValidType(this.hour))) {
    return false;
  }
  if (this.minute !== null && (this.minute < 0 || this.minute > 59 || !isValidType(this.minute))) {
    return false;
  }
  if (this.second !== null && (this.second < 0 || this.second > 59 || !isValidType(this.second))) {
    return false;
  }
  if (this.date !== null) {
    if(!isValidType(this.date)) {
      return false;
    }
    switch (this.month) {
      case 3:
      case 5:
      case 8:
      case 10:
        if (this.date < 1 || this. date > 30) {
          return false;
        }
        break;
      case 1:
        if (this.date < 1 || this. date > 29) {
          return false;
        }
        break;
      default:
        if (this.date < 1 || this. date > 31) {
          return false;
        }
    }
  }
  return true;
};

RecurrenceRule.prototype.nextInvocationDate = function(base) {
  const next = this._nextInvocationDate(base);
  return next ? next.toDate() : null;
};

RecurrenceRule.prototype._nextInvocationDate = function(base) {
  base = ((base instanceof CronDate) || (base instanceof Date)) ? base : (new Date());
  if (!this.recurs) {
    return null;
  }

  if(!this.isValid()) {
    return null;
  }

  const years = expandMatcher(this.year, 0, 9999);
  if (years !== null && years.length === 0) {
    return null;
  }

  const fields = [
    expandMatcher(this.second, 0, 59),
    expandMatcher(this.minute, 0, 59),
    expandMatcher(this.hour, 0, 23),
    expandMatcher(this.date, 1, 31),
    expandMatcher(this.month, 0, 11),
    expandMatcher(this.dayOfWeek, 0, 6)
  ];
  if (fields.some(function(field) { return field !== null && field.length === 0; })) {
    return null;
  }

  // cron-parser treats restricted day-of-month/day-of-week as OR, while
  // RecurrenceRule requires both; wildcard day-of-week and filter below.
  const expression = fields.map(function(field, index) {
    if (field === null || (index === 5 && fields[3] !== null)) {
      return '*';
    }
    const values = index === 4 ? field.map(function(month) { return month + 1; }) : field;
    return values.join(',');
  }).join(' ');

  let currentDate = new Date(base.getTime());
  if (years !== null) {
    const baseYear = new CronDate(base.getTime(), this.tz).getFullYear();
    if (baseYear < years[0]) {
      const start = new CronDate(base.getTime(), this.tz);
      start.setMonth(0);
      start.setDate(1);
      start.setHours(0);
      start.setMinutes(0);
      start.setSeconds(0);
      start.setFullYear(years[0]);
      currentDate = new Date(start.getTime() - 1000);
    }
  }

  let iterator;
  try {
    iterator = cronParser.parseExpression(expression, {
      currentDate: currentDate,
      tz: this.tz
    });
  } catch (err) {
    return null;
  }

  for (let i = 0; i < 100000; i++) {
    let next;
    try {
      next = iterator.next();
    } catch (err) {
      return null;
    }
    // cron-parser can shift or skip a requested wall time that actually
    // exists at the end of a fractional-hour DST gap (e.g. 03:45 in
    // Pacific/Chatham, 02:30 in Australia/Lord_Howe). Check the gap
    // itself before accepting a shifted candidate or a later day.
    const earlier = earlierGapOccurrence(base.getTime(), next, this);
    if (earlier !== null) {
      return earlier;
    }
    if (years !== null && next.getFullYear() > years[years.length - 1]) {
      return null;
    }
    if (recurMatch(next.getFullYear(), this.year) &&
        recurMatch(next.getMonth(), this.month) &&
        recurMatch(next.getDate(), this.date) &&
        recurMatch(next.getDay(), this.dayOfWeek) &&
        recurMatch(next.getHours(), this.hour) &&
        recurMatch(next.getMinutes(), this.minute) &&
        recurMatch(next.getSeconds(), this.second)) {
      return next;
    }
    // A spring-forward gap shifts a nonexistent wall time past the gap
    // (02:30 becomes 03:30), so its clock fields no longer match the rule.
    // Accept it when every other field matches and the shifted time is the
    // first occurrence for that day; cron text behaves the same way.
    if (this.hour !== null && !recurMatch(next.getHours(), this.hour) &&
        recurMatch(next.getFullYear(), this.year) &&
        recurMatch(next.getMonth(), this.month) &&
        recurMatch(next.getDate(), this.date) &&
        recurMatch(next.getDay(), this.dayOfWeek) &&
        recurMatch(next.getMinutes(), this.minute) &&
        recurMatch(next.getSeconds(), this.second) &&
        isGapShifted(next, this)) {
      return next;
    }
  }

  return null;
};

function expandMatcher(matcher, min, max) {
  if (matcher == null) {
    return null;
  }
  const values = new Set();
  function add(item) {
    if (Array.isArray(item)) {
      item.forEach(add);
    } else if (item instanceof Range) {
      for (let value = min; value <= max; value++) {
        if (item.contains(value)) {
          values.add(value);
        }
      }
    } else {
      const value = Number(item);
      if (Number.isInteger(value) && value >= min && value <= max) {
        values.add(value);
      }
    }
  }
  add(matcher);
  return Array.from(values).sort(function(a, b) { return a - b; });
}

// If a spring-forward transition falls between base and the candidate
// cron-parser returned, work out the rule's occurrence on that transition
// directly: a requested wall time inside the gap shifts past it, and one
// at/after the gap end exists at its own instant even if cron-parser
// shifted it further or skipped to the next day. Returns that occurrence
// when it is earlier than the candidate, otherwise null.
function earlierGapOccurrence(baseMs, candidate, rule) {
  if (!rule.tz) {
    return null;
  }
  const candidateMs = candidate.getTime();
  const windowMs = 72 * 3600000;
  const windows = [
    [baseMs, Math.min(candidateMs, baseMs + windowMs)],
    [Math.max(baseMs, candidateMs - windowMs), candidateMs]
  ];
  for (const [startMs, endMs] of windows) {
    const occurrence = gapOccurrenceInWindow(startMs, endMs, baseMs, candidateMs, rule);
    if (occurrence !== null) {
      return occurrence;
    }
  }
  return null;
}

function gapOccurrenceInWindow(startMs, endMs, baseMs, candidateMs, rule) {
  const startSec = Math.floor(startMs / 1000);
  const endSec = Math.floor(endMs / 1000);
  if (endSec <= startSec || offsetAt(startSec, rule.tz) === offsetAt(endSec, rule.tz)) {
    return null;
  }
  // Binary-search the first second carrying the new offset.
  let lo = startSec;
  let hi = endSec;
  const startOffset = offsetAt(startSec, rule.tz);
  while (hi - lo > 1) {
    const mid = Math.floor((lo + hi) / 2);
    if (offsetAt(mid, rule.tz) === startOffset) {
      lo = mid;
    } else {
      hi = mid;
    }
  }
  const gap = offsetAt(hi, rule.tz) - offsetAt(hi - 1, rule.tz);
  if (gap <= 0 || gap > 48 * 3600000) {
    return null;
  }
  const gapEndWall = wallTime(new CronDate(hi * 1000, rule.tz));
  const gapStartWall = gapEndWall - gap;
  for (let wall = gapStartWall; wall < gapEndWall + gap; wall += 1000) {
    const intended = new Date(wall);
    if (!recurMatch(intended.getUTCFullYear(), rule.year) ||
        !recurMatch(intended.getUTCMonth(), rule.month) ||
        !recurMatch(intended.getUTCDate(), rule.date) ||
        !recurMatch(intended.getUTCDay(), rule.dayOfWeek) ||
        !recurMatch(intended.getUTCHours(), rule.hour) ||
        !recurMatch(intended.getUTCMinutes(), rule.minute) ||
        !recurMatch(intended.getUTCSeconds(), rule.second)) {
      continue;
    }
    const instant = wall < gapEndWall
      ? hi * 1000 + (wall - gapStartWall)
      : hi * 1000 + (wall - gapEndWall);
    if (instant > baseMs && instant < candidateMs) {
      return new CronDate(instant, rule.tz);
    }
  }
  return null;
}

function offsetAt(sec, tz) {
  return wallTime(new CronDate(sec * 1000, tz)) - sec * 1000;
}

function isGapShifted(next, rule) {
  const before = new CronDate(next.getTime() - 3 * 3600000, rule.tz);
  const gap = (wallTime(next) - next.getTime()) - (wallTime(before) - before.getTime());
  if (gap <= 0) {
    return false;
  }
  const intended = new Date(wallTime(next) - gap);
  return intended.getUTCFullYear() === next.getFullYear() &&
    intended.getUTCMonth() === next.getMonth() &&
    intended.getUTCDate() === next.getDate() &&
    recurMatch(intended.getUTCHours(), rule.hour) &&
    intended.getUTCMinutes() === next.getMinutes() &&
    intended.getUTCSeconds() === next.getSeconds();
}

function wallTime(date) {
  return Date.UTC(date.getFullYear(), date.getMonth(), date.getDate(),
    date.getHours(), date.getMinutes(), date.getSeconds());
}

function recurMatch(val, matcher) {
  if (matcher == null) {
    return true;
  }

  if (typeof matcher === 'number') {
    return (val === matcher);
  } else if(typeof matcher === 'string') {
    return (val === Number(matcher));
  } else if (matcher instanceof Range) {
    return matcher.contains(val);
  } else if (Array.isArray(matcher) || (matcher instanceof Array)) {
    for (let i = 0; i < matcher.length; i++) {
      if (recurMatch(val, matcher[i])) {
        return true;
      }
    }
  }

  return false;
}

/* Date-based scheduler */
function runOnDate(date, job) {
  const now = Date.now();
  const then = date.getTime();

  return lt.setTimeout(function() {
    if (then > Date.now())
      runOnDate(date, job);
    else
      job();
  }, (then < now ? 0 : then - now));
}

function scheduleInvocation(invocation) {
  sorted.add(invocations, invocation, sorter);
  prepareNextInvocation();
  const date = invocation.fireDate instanceof CronDate ? invocation.fireDate.toDate() : invocation.fireDate;
  invocation.job.emit('scheduled', date);
}

function prepareNextInvocation() {
  if (invocations.length > 0 && currentInvocation !== invocations[0]) {
    if (currentInvocation !== null) {
      lt.clearTimeout(currentInvocation.timerID);
      currentInvocation.timerID = null;
      currentInvocation = null;
    }

    currentInvocation = invocations[0];

    const job = currentInvocation.job;
    const cinv = currentInvocation;
    currentInvocation.timerID = runOnDate(currentInvocation.fireDate, function() {
      currentInvocationFinished();

      if (job.callback) {
        job.callback();
      }

      if (cinv.recurrenceRule.recurs || cinv.recurrenceRule._endDate === null) {
        const inv = scheduleNextRecurrence(cinv.recurrenceRule, cinv.job, cinv.fireDate, cinv.endDate);
        if (inv !== null) {
          inv.job.trackInvocation(inv);
        }
      }

      job.stopTrackingInvocation(cinv);

      try {
        const result = job.invoke(cinv.fireDate instanceof CronDate ? cinv.fireDate.toDate() : cinv.fireDate);
        job.emit('run');
        job.running += 1;

        if (result instanceof Promise) {
          result.then(function (value) {
            job.emit('success', value);
            job.running -= 1;
          }).catch(function (err) {
            job.emit('error', err);
            job.running -= 1;
          });
        } else {
          job.emit('success', result);
          job.running -= 1;
        }
      } catch (err) {
        job.emit('error', err);
        job.running -= 1;
      }

      if (job.isOneTimeJob) {
        job.deleteFromSchedule();
      }
    });
  }
}

function currentInvocationFinished() {
  invocations.shift();
  currentInvocation = null;
  prepareNextInvocation();
}

function cancelInvocation(invocation) {
  const idx = invocations.indexOf(invocation);
  if (idx > -1) {
    invocations.splice(idx, 1);
    if (invocation.timerID !== null) {
      lt.clearTimeout(invocation.timerID);
    }

    if (currentInvocation === invocation) {
      currentInvocation = null;
    }

    invocation.job.emit('canceled', invocation.fireDate);
    prepareNextInvocation();
  }
}

/* Recurrence scheduler */
function scheduleNextRecurrence(rule, job, prevDate, endDate) {

  prevDate = (prevDate instanceof CronDate) ? prevDate : new CronDate();

  const date = (rule instanceof RecurrenceRule) ? rule._nextInvocationDate(prevDate) : rule.next();
  if (date === null) {
    return null;
  }

  if ((endDate instanceof CronDate) && date.getTime() > endDate.getTime()) {
    return null;
  }

  const inv = new Invocation(job, date, rule, endDate);
  scheduleInvocation(inv);

  return inv;
}

module.exports = {
  Range,
  RecurrenceRule,
  Invocation,
  cancelInvocation,
  scheduleInvocation,
  scheduleNextRecurrence,
  sorter,
  _invocations: invocations
}
