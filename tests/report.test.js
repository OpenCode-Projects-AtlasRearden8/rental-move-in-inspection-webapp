'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const Logic = require('../report.js');

const PHOTO = {
  name: 'wall.jpg',
  dataUrl: 'data:image/jpeg;base64,AAAA',
  width: 800,
  height: 600
};

function ratedInspection() {
  const inspection = Logic.createInspection({
    propertyLabel: '12B Maple Court',
    moveInDate: '2026-12-14',
    now: '2026-12-14T10:00:00Z'
  });
  const room = inspection.rooms[0];
  Logic.setRating(inspection, room.id, room.items[0].id, 'good');
  Logic.setRating(inspection, room.id, room.items[1].id, 'fair');
  Logic.setRating(inspection, room.id, room.items[2].id, 'damaged');
  Logic.setRating(inspection, room.id, room.items[3].id, 'na');
  Logic.setNote(inspection, room.id, room.items[0].id, 'Small scuff near the door.');
  Logic.addPhoto(inspection, room.id, room.items[0].id, PHOTO, '2026-12-14T10:05:00Z');
  return inspection;
}

test('default rooms are fresh, prompted, and uniquely identified', function () {
  const first = Logic.defaultRooms();
  const second = Logic.defaultRooms();
  assert.ok(first.length >= 6);
  assert.notEqual(first[0].id, second[0].id);

  const itemIds = new Set();
  first.forEach(function (room) {
    assert.ok(room.name.length > 0);
    assert.ok(room.items.length >= 5);
    room.items.forEach(function (item) {
      assert.ok(item.label.length > 0);
      assert.equal(item.rating, '');
      assert.deepEqual(item.photos, []);
      assert.ok(!itemIds.has(item.id));
      itemIds.add(item.id);
    });
  });
  assert.ok(itemIds.size > 30);
});

test('createInspection normalizes details and keeps a stable timestamp', function () {
  const inspection = Logic.createInspection({
    propertyLabel: '  12B   Maple Court  ',
    moveInDate: '2026-12-14',
    notes: 'Mailbox key missing.',
    now: '2026-12-14T10:00:00Z'
  });
  assert.equal(inspection.version, 1);
  assert.equal(inspection.propertyLabel, '12B Maple Court');
  assert.equal(inspection.moveInDate, '2026-12-14');
  assert.equal(inspection.notes, 'Mailbox key missing.');
  assert.equal(inspection.createdAt, '2026-12-14T10:00:00.000Z');
  assert.equal(inspection.updatedAt, '2026-12-14T10:00:00.000Z');
  assert.ok(inspection.rooms.length > 0);
});

test('invalid move-in dates are dropped instead of stored as text', function () {
  const inspection = Logic.createInspection({ moveInDate: '2026-02-31' });
  assert.equal(inspection.moveInDate, '');
});

test('addRoom trims names, rejects duplicates, and updates the timestamp', function () {
  const inspection = Logic.createInspection({ now: '2026-12-14T10:00:00Z' });
  const room = Logic.addRoom(inspection, '  Balcony  ', '2026-12-14T11:00:00Z');
  assert.equal(room.name, 'Balcony');
  assert.equal(inspection.updatedAt, '2026-12-14T11:00:00.000Z');
  assert.equal(Logic.addRoom(inspection, 'balcony'), null);
  assert.equal(Logic.addRoom(inspection, '   '), null);
});

test('removeRoom refuses to remove the final room', function () {
  const inspection = Logic.createInspection();
  while (inspection.rooms.length > 1) {
    assert.equal(Logic.removeRoom(inspection, inspection.rooms[0].id), true);
  }
  assert.equal(Logic.removeRoom(inspection, inspection.rooms[0].id), false);
  assert.equal(inspection.rooms.length, 1);
});

test('addItem and removeItem work within a room', function () {
  const inspection = Logic.createInspection();
  const room = inspection.rooms[0];
  const item = Logic.addItem(inspection, room.id, '  Loose railing  ', '2026-12-14T11:00:00Z');
  assert.equal(item.label, 'Loose railing');
  assert.equal(Logic.addItem(inspection, room.id, 'loose railing'), null);
  assert.equal(Logic.addItem(inspection, room.id, '   '), null);
  assert.equal(Logic.removeItem(inspection, room.id, item.id), true);
  assert.equal(Logic.removeItem(inspection, room.id, item.id), false);
});

test('setRating accepts known conditions and rejects unknown ones', function () {
  const inspection = Logic.createInspection();
  const room = inspection.rooms[0];
  const item = room.items[0];
  assert.equal(Logic.setRating(inspection, room.id, item.id, 'fair').rating, 'fair');
  assert.throws(function () {
    Logic.setRating(inspection, room.id, item.id, 'great');
  }, /Unknown condition rating/);
  assert.equal(Logic.setRating(inspection, room.id, 'missing', 'good'), null);
  assert.equal(Logic.ratingLabel('fair'), 'Fair');
  assert.equal(Logic.ratingLabel(''), 'Not rated');
  assert.equal(Logic.isValidRating('na'), true);
  assert.equal(Logic.isValidRating(''), false);
});

test('setNote preserves typed spacing but caps the length', function () {
  const inspection = Logic.createInspection();
  const room = inspection.rooms[0];
  const item = room.items[0];
  Logic.setNote(inspection, room.id, item.id, '  scuff on wall  ');
  assert.equal(item.note, '  scuff on wall  ');
  Logic.setNote(inspection, room.id, item.id, 'x'.repeat(2500));
  assert.equal(item.note.length, Logic.MAX_ITEM_NOTE_LENGTH);
  assert.equal(Logic.setNote(inspection, room.id, 'missing', 'text'), null);
});

test('photos validate, cap at four per check, and support captions', function () {
  const inspection = Logic.createInspection();
  const room = inspection.rooms[0];
  const item = room.items[0];
  const photo = Logic.addPhoto(inspection, room.id, item.id, PHOTO, '2026-12-14T10:05:00Z');
  assert.ok(photo.id);
  assert.equal(photo.addedAt, '2026-12-14T10:05:00.000Z');
  assert.equal(item.photos.length, 1);

  assert.equal(Logic.addPhoto(inspection, room.id, item.id, { dataUrl: 'javascript:alert(1)' }), null);
  assert.equal(Logic.addPhoto(inspection, room.id, item.id, { dataUrl: 'data:image/png;base64,AAAA', name: '' }).name, 'Photo');

  for (let index = item.photos.length; index < Logic.MAX_PHOTOS_PER_ITEM; index += 1) {
    assert.ok(Logic.addPhoto(inspection, room.id, item.id, PHOTO));
  }
  assert.equal(item.photos.length, Logic.MAX_PHOTOS_PER_ITEM);
  assert.equal(Logic.addPhoto(inspection, room.id, item.id, PHOTO), null);

  const firstPhoto = item.photos[0];
  assert.equal(Logic.setPhotoCaption(inspection, room.id, item.id, firstPhoto.id, '  Cracked tile  ').caption, '  Cracked tile  ');
  assert.equal(Logic.setPhotoCaption(inspection, room.id, item.id, 'missing', 'x'), null);
  assert.equal(Logic.removePhoto(inspection, room.id, item.id, firstPhoto.id), true);
  assert.equal(Logic.removePhoto(inspection, room.id, item.id, firstPhoto.id), false);
});

test('summarize counts ratings, notes, photos, and per-room progress', function () {
  const inspection = ratedInspection();
  const summary = Logic.summarize(inspection);
  const roomSummary = summary.rooms[0];
  assert.equal(summary.ratedItems, 4);
  assert.equal(summary.counts.good, 1);
  assert.equal(summary.counts.fair, 1);
  assert.equal(summary.counts.damaged, 1);
  assert.equal(summary.counts.na, 1);
  assert.equal(summary.noteCount, 1);
  assert.equal(summary.photoCount, 1);
  assert.equal(summary.percentRated, Math.round((4 / summary.totalItems) * 100));
  assert.equal(roomSummary.rated, 4);
  assert.equal(roomSummary.total, inspection.rooms[0].items.length);
  assert.equal(roomSummary.counts.good, 1);
});

test('buildReport is timestamped, self-contained, and does not alias the inspection', function () {
  const inspection = ratedInspection();
  const report = Logic.buildReport(inspection, { generatedAt: '2026-12-15T09:30:00Z' });
  assert.equal(report.format, Logic.REPORT_FORMAT);
  assert.equal(report.generatedAt, '2026-12-15T09:30:00.000Z');
  assert.equal(report.inspectionId, inspection.id);
  assert.equal(report.startedAt, inspection.createdAt);
  assert.equal(report.disclaimer, Logic.DISCLAIMER);
  assert.equal(report.summary.totalItems, Logic.summarize(inspection).totalItems);
  assert.equal(report.rooms[0].items[0].ratingLabel, 'Good');
  assert.equal(report.rooms[0].items[0].photos[0].dataUrl, PHOTO.dataUrl);
  assert.match(JSON.stringify(report), /data:image\/jpeg;base64,AAAA/);

  report.rooms[0].items[0].label = 'Changed';
  report.rooms[0].items[1].note = 'Changed';
  assert.notEqual(inspection.rooms[0].items[0].label, 'Changed');
  assert.notEqual(inspection.rooms[0].items[1].note, 'Changed');
});

test('toPlainText produces a readable report with notes and photo captions', function () {
  const inspection = ratedInspection();
  const report = Logic.buildReport(inspection, { generatedAt: '2026-12-15T09:30:00Z' });
  const text = Logic.toPlainText(report);
  assert.match(text, /Move-In Condition Report/);
  assert.match(text, /Generated: 2026-12-15T09:30:00.000Z/);
  assert.match(text, /Property: 12B Maple Court/);
  assert.match(text, /KITCHEN/);
  assert.match(text, /Walls, ceilings, and paint: Good/);
  assert.match(text, /Note: Small scuff near the door\./);
  assert.match(text, /Photo 1/);
  assert.match(text, /not legal advice/);
});

test('a JSON report round-trips back into an editable inspection', function () {
  const inspection = ratedInspection();
  const report = Logic.buildReport(inspection, { generatedAt: '2026-12-15T09:30:00Z' });
  const restored = Logic.parseInspection(JSON.stringify(report));
  assert.equal(restored.id, inspection.id);
  assert.equal(restored.createdAt, inspection.createdAt);
  assert.equal(restored.updatedAt, inspection.updatedAt);
  assert.equal(restored.propertyLabel, inspection.propertyLabel);
  assert.equal(restored.rooms.length, inspection.rooms.length);
  assert.equal(restored.rooms[0].items[0].rating, 'good');
  assert.equal(restored.rooms[0].items[0].note, 'Small scuff near the door.');
  assert.equal(restored.rooms[0].items[0].photos[0].dataUrl, PHOTO.dataUrl);
  assert.equal(restored.rooms[0].items[0].photos[0].caption, '');
});

test('serializeInspection round-trips a saved inspection', function () {
  const inspection = ratedInspection();
  const restored = Logic.parseInspection(Logic.serializeInspection(inspection));
  assert.equal(restored.propertyLabel, '12B Maple Court');
  assert.equal(restored.rooms[0].items[2].rating, 'damaged');
  assert.equal(restored.rooms[0].items[0].photos.length, 1);
});

test('parseInspection rejects malformed input', function () {
  assert.throws(function () {
    Logic.parseInspection('{');
  }, /valid JSON/);
  assert.throws(function () {
    Logic.parseInspection({ foo: 'bar' });
  }, /inspection record/);
  assert.throws(function () {
    Logic.parseInspection({ rooms: 'not an array' });
  }, /inspection record/);
});

test('parseInspection sanitizes names, ratings, notes, and unsafe photo URLs', function () {
  const restored = Logic.parseInspection({
    propertyLabel: 'x'.repeat(200),
    rooms: [{
      name: '   ',
      items: [{
        label: '',
        rating: 'great',
        note: 'x'.repeat(3000),
        photos: [
          { dataUrl: 'javascript:alert(1)' },
          { dataUrl: 'data:image/jpeg;base64,AAAA' }
        ]
      }]
    }]
  }, '2026-12-14T10:00:00Z');
  assert.equal(restored.propertyLabel.length, Logic.MAX_PROPERTY_LENGTH);
  assert.equal(restored.rooms[0].name, 'Room 1');
  assert.equal(restored.rooms[0].items[0].label, 'Check 1');
  assert.equal(restored.rooms[0].items[0].rating, '');
  assert.equal(restored.rooms[0].items[0].note.length, Logic.MAX_ITEM_NOTE_LENGTH);
  assert.equal(restored.rooms[0].items[0].photos.length, 1);
  assert.equal(restored.createdAt, '2026-12-14T10:00:00.000Z');
});

test('reportFilename uses the report date', function () {
  assert.equal(Logic.reportFilename('2026-12-15T09:30:00Z'), 'move-in-report-2026-12-15.json');
  assert.equal(Logic.reportFilename('not a date'), 'move-in-report-' + new Date().toISOString().slice(0, 10) + '.json');
});
