(function (root, factory) {
  if (typeof module === 'object' && module.exports) {
    module.exports = factory();
  } else {
    root.InspectionLogic = factory();
  }
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  'use strict';

  const VERSION = 1;
  const REPORT_FORMAT = 'asdale-move-in-report';
  const MAX_ROOMS = 50;
  const MAX_ITEMS_PER_ROOM = 100;
  const MAX_PHOTOS_PER_ITEM = 4;
  const MAX_PHOTO_DATA_LENGTH = 3500000;
  const MAX_PROPERTY_LENGTH = 160;
  const MAX_NOTES_LENGTH = 4000;
  const MAX_ROOM_NAME_LENGTH = 60;
  const MAX_ITEM_LABEL_LENGTH = 140;
  const MAX_ITEM_NOTE_LENGTH = 2000;
  const MAX_CAPTION_LENGTH = 200;

  const DISCLAIMER = 'This report records the renter\'s own observations at the time shown. It is not legal advice. Keep a copy of this file and the original photos. Tenancy rules vary by location and lease.';

  const CONDITIONS = [
    { value: 'good', label: 'Good', hint: 'No issues found.' },
    { value: 'fair', label: 'Fair', hint: 'Normal wear, works as expected.' },
    { value: 'poor', label: 'Poor', hint: 'Needs repair or is visibly worn.' },
    { value: 'damaged', label: 'Damaged', hint: 'Broken, unsafe, or not working.' },
    { value: 'na', label: 'N/A', hint: 'Not applicable or not inspected.' }
  ];

  const CONDITION_VALUES = CONDITIONS.map(function (condition) {
    return condition.value;
  });

  const RATING_LABELS = CONDITIONS.reduce(function (labels, condition) {
    labels[condition.value] = condition.label;
    return labels;
  }, {});

  const ROOM_TEMPLATES = [
    {
      name: 'Kitchen',
      items: [
        'Walls, ceilings, and paint',
        'Floors and baseboards',
        'Countertops and cabinets',
        'Sink, faucet, and drain',
        'Stove, oven, and range hood',
        'Refrigerator and freezer',
        'Outlets and light fixtures',
        'Windows and screens',
        'Doors, locks, and seals',
        'Signs of pests, mold, or leaks'
      ]
    },
    {
      name: 'Bathroom',
      items: [
        'Walls, ceilings, and paint',
        'Floors and baseboards',
        'Tub, shower, and surround',
        'Toilet and tank',
        'Sink, vanity, and mirror',
        'Exhaust fan and ventilation',
        'Caulk, grout, and seals',
        'Outlets and light fixtures',
        'Doors and locks',
        'Signs of mold, leaks, or pests'
      ]
    },
    {
      name: 'Bedroom',
      items: [
        'Walls, ceilings, and paint',
        'Floors and baseboards',
        'Closet, shelves, and doors',
        'Windows, blinds, and screens',
        'Outlets and light fixtures',
        'Smoke and carbon monoxide detectors',
        'Doors and locks',
        'Signs of pests, mold, or leaks'
      ]
    },
    {
      name: 'Living area',
      items: [
        'Walls, ceilings, and paint',
        'Floors and baseboards',
        'Windows, blinds, and screens',
        'Outlets and light fixtures',
        'Doors and locks',
        'Smoke and carbon monoxide detectors',
        'Included furniture and fixtures',
        'Signs of pests, mold, or leaks'
      ]
    },
    {
      name: 'Entry and hallway',
      items: [
        'Walls, ceilings, and paint',
        'Floors and baseboards',
        'Entry door, deadbolt, and chain',
        'Peephole or intercom',
        'Outlets and light fixtures',
        'Signs of pests, mold, or leaks'
      ]
    },
    {
      name: 'Laundry and utility',
      items: [
        'Washer and dryer connections',
        'Water heater and shutoff access',
        'Electrical panel access',
        'Floors, walls, and drains',
        'Ventilation and exhaust',
        'Signs of leaks or pests'
      ]
    },
    {
      name: 'Other spaces',
      items: [
        'Balcony, patio, or porch',
        'Parking space or garage',
        'Storage area or shed',
        'Mailbox and keys received',
        'General odors and noise',
        'Anything else you noticed'
      ]
    }
  ];

  const DATA_URL_PATTERN = /^data:image\/(?:jpeg|jpg|png|webp);base64,[A-Za-z0-9+/=]+$/;

  function isPlainObject(value) {
    return Boolean(value) && typeof value === 'object' && !Array.isArray(value);
  }

  function makeId(prefix) {
    return prefix + '_' + Date.now().toString(36) + '_' + Math.random().toString(36).slice(2, 9);
  }

  function isoNow(value) {
    let date = value ? new Date(value) : new Date();
    if (isNaN(date.getTime())) {
      date = new Date();
    }
    return date.toISOString();
  }

  function validDateOnly(value) {
    if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value)) {
      return false;
    }
    const date = new Date(value + 'T00:00:00Z');
    return !isNaN(date.getTime()) && date.toISOString().slice(0, 10) === value;
  }

  function cleanText(value, maxLength) {
    if (typeof value !== 'string') {
      return '';
    }
    return value.trim().replace(/\s+/g, ' ').slice(0, maxLength);
  }

  function capText(value, maxLength) {
    if (typeof value !== 'string') {
      return '';
    }
    return value.slice(0, maxLength);
  }

  function positiveInt(value) {
    const number = Number(value);
    if (!isFinite(number) || number < 0) {
      return 0;
    }
    return Math.round(number);
  }

  function isValidRating(rating) {
    return CONDITION_VALUES.indexOf(rating) !== -1;
  }

  function ratingLabel(rating) {
    return RATING_LABELS[rating] || 'Not rated';
  }

  function uniqueId(candidate, prefix, seen) {
    let id = typeof candidate === 'string' && candidate.trim()
      ? candidate.trim().slice(0, 80)
      : makeId(prefix);
    if (seen.has(id)) {
      id = makeId(prefix);
    }
    while (seen.has(id)) {
      id = makeId(prefix);
    }
    seen.add(id);
    return id;
  }

  function makeItem(label) {
    return {
      id: makeId('item'),
      label: label,
      rating: '',
      note: '',
      photos: []
    };
  }

  function defaultRooms() {
    return ROOM_TEMPLATES.map(function (template) {
      return {
        id: makeId('room'),
        name: template.name,
        items: template.items.map(makeItem)
      };
    });
  }

  function createInspection(options) {
    const settings = isPlainObject(options) ? options : {};
    const createdAt = isoNow(settings.now);
    return {
      version: VERSION,
      id: makeId('insp'),
      createdAt: createdAt,
      updatedAt: createdAt,
      propertyLabel: cleanText(settings.propertyLabel, MAX_PROPERTY_LENGTH),
      moveInDate: validDateOnly(settings.moveInDate) ? settings.moveInDate : '',
      notes: capText(settings.notes, MAX_NOTES_LENGTH),
      rooms: defaultRooms()
    };
  }

  function touch(inspection, now) {
    inspection.updatedAt = isoNow(now);
  }

  function findRoom(inspection, roomId) {
    if (!inspection || !Array.isArray(inspection.rooms)) {
      return null;
    }
    return inspection.rooms.find(function (room) {
      return room.id === roomId;
    }) || null;
  }

  function findItem(room, itemId) {
    if (!room || !Array.isArray(room.items)) {
      return null;
    }
    return room.items.find(function (item) {
      return item.id === itemId;
    }) || null;
  }

  function addRoom(inspection, name, now) {
    const roomName = cleanText(name, MAX_ROOM_NAME_LENGTH);
    if (!roomName) {
      return null;
    }
    const duplicate = inspection.rooms.some(function (room) {
      return room.name.toLowerCase() === roomName.toLowerCase();
    });
    if (duplicate) {
      return null;
    }
    const room = {
      id: makeId('room'),
      name: roomName,
      items: []
    };
    inspection.rooms.push(room);
    touch(inspection, now);
    return room;
  }

  function removeRoom(inspection, roomId, now) {
    if (inspection.rooms.length <= 1) {
      return false;
    }
    const index = inspection.rooms.findIndex(function (room) {
      return room.id === roomId;
    });
    if (index === -1) {
      return false;
    }
    inspection.rooms.splice(index, 1);
    touch(inspection, now);
    return true;
  }

  function addItem(inspection, roomId, label, now) {
    const room = findRoom(inspection, roomId);
    const itemLabel = cleanText(label, MAX_ITEM_LABEL_LENGTH);
    if (!room || !itemLabel) {
      return null;
    }
    const duplicate = room.items.some(function (item) {
      return item.label.toLowerCase() === itemLabel.toLowerCase();
    });
    if (duplicate) {
      return null;
    }
    const item = makeItem(itemLabel);
    room.items.push(item);
    touch(inspection, now);
    return item;
  }

  function removeItem(inspection, roomId, itemId, now) {
    const room = findRoom(inspection, roomId);
    if (!room) {
      return false;
    }
    const index = room.items.findIndex(function (item) {
      return item.id === itemId;
    });
    if (index === -1) {
      return false;
    }
    room.items.splice(index, 1);
    touch(inspection, now);
    return true;
  }

  function setRating(inspection, roomId, itemId, rating, now) {
    if (!isValidRating(rating)) {
      throw new Error('Unknown condition rating.');
    }
    const item = findItem(findRoom(inspection, roomId), itemId);
    if (!item) {
      return null;
    }
    item.rating = rating;
    touch(inspection, now);
    return item;
  }

  function setNote(inspection, roomId, itemId, note, now) {
    const item = findItem(findRoom(inspection, roomId), itemId);
    if (!item) {
      return null;
    }
    item.note = capText(note, MAX_ITEM_NOTE_LENGTH);
    touch(inspection, now);
    return item;
  }

  function normalizePhoto(photo, now, seen) {
    if (!isPlainObject(photo)) {
      return null;
    }
    const dataUrl = typeof photo.dataUrl === 'string' ? photo.dataUrl : '';
    if (!DATA_URL_PATTERN.test(dataUrl) || dataUrl.length > MAX_PHOTO_DATA_LENGTH) {
      return null;
    }
    return {
      id: uniqueId(photo.id, 'photo', seen),
      name: cleanText(photo.name, 120) || 'Photo',
      caption: capText(photo.caption, MAX_CAPTION_LENGTH),
      dataUrl: dataUrl,
      width: positiveInt(photo.width),
      height: positiveInt(photo.height),
      addedAt: isoNow(photo.addedAt || now)
    };
  }

  function addPhoto(inspection, roomId, itemId, photo, now) {
    const item = findItem(findRoom(inspection, roomId), itemId);
    if (!item || item.photos.length >= MAX_PHOTOS_PER_ITEM) {
      return null;
    }
    const normalized = normalizePhoto(photo, now, new Set());
    if (!normalized) {
      return null;
    }
    item.photos.push(normalized);
    touch(inspection, now);
    return normalized;
  }

  function setPhotoCaption(inspection, roomId, itemId, photoId, caption, now) {
    const item = findItem(findRoom(inspection, roomId), itemId);
    if (!item) {
      return null;
    }
    const photo = item.photos.find(function (entry) {
      return entry.id === photoId;
    });
    if (!photo) {
      return null;
    }
    photo.caption = capText(caption, MAX_CAPTION_LENGTH);
    touch(inspection, now);
    return photo;
  }

  function removePhoto(inspection, roomId, itemId, photoId, now) {
    const item = findItem(findRoom(inspection, roomId), itemId);
    if (!item) {
      return false;
    }
    const index = item.photos.findIndex(function (photo) {
      return photo.id === photoId;
    });
    if (index === -1) {
      return false;
    }
    item.photos.splice(index, 1);
    touch(inspection, now);
    return true;
  }

  function summarize(inspection) {
    const counts = { good: 0, fair: 0, poor: 0, damaged: 0, na: 0 };
    let totalItems = 0;
    let ratedItems = 0;
    let noteCount = 0;
    let photoCount = 0;

    const rooms = inspection.rooms.map(function (room) {
      const roomCounts = { good: 0, fair: 0, poor: 0, damaged: 0, na: 0 };
      let roomRated = 0;
      room.items.forEach(function (item) {
        totalItems += 1;
        if (isValidRating(item.rating)) {
          counts[item.rating] += 1;
          roomCounts[item.rating] += 1;
          ratedItems += 1;
          roomRated += 1;
        }
        if (capText(item.note, MAX_ITEM_NOTE_LENGTH).trim()) {
          noteCount += 1;
        }
        photoCount += item.photos.length;
      });
      return {
        id: room.id,
        name: room.name,
        total: room.items.length,
        rated: roomRated,
        counts: roomCounts
      };
    });

    return {
      totalItems: totalItems,
      ratedItems: ratedItems,
      percentRated: totalItems ? Math.round((ratedItems / totalItems) * 100) : 0,
      counts: counts,
      noteCount: noteCount,
      photoCount: photoCount,
      rooms: rooms
    };
  }

  function copyCounts(counts) {
    return {
      good: counts.good,
      fair: counts.fair,
      poor: counts.poor,
      damaged: counts.damaged,
      na: counts.na
    };
  }

  function buildReport(inspection, options) {
    const settings = isPlainObject(options) ? options : {};
    const summary = summarize(inspection);
    const report = {
      format: REPORT_FORMAT,
      formatVersion: VERSION,
      title: 'Move-In Condition Report',
      generatedAt: isoNow(settings.generatedAt),
      inspectionId: inspection.id,
      startedAt: inspection.createdAt,
      updatedAt: inspection.updatedAt,
      propertyLabel: inspection.propertyLabel,
      moveInDate: inspection.moveInDate,
      notes: inspection.notes,
      disclaimer: DISCLAIMER,
      summary: {
        totalItems: summary.totalItems,
        ratedItems: summary.ratedItems,
        percentRated: summary.percentRated,
        counts: copyCounts(summary.counts),
        noteCount: summary.noteCount,
        photoCount: summary.photoCount,
        rooms: summary.rooms.map(function (room) {
          return {
            id: room.id,
            name: room.name,
            total: room.total,
            rated: room.rated,
            counts: copyCounts(room.counts)
          };
        })
      },
      rooms: inspection.rooms.map(function (room) {
        return {
          id: room.id,
          name: room.name,
          items: room.items.map(function (item) {
            return {
              id: item.id,
              label: item.label,
              rating: item.rating,
              ratingLabel: ratingLabel(item.rating),
              note: item.note,
              photos: item.photos.map(function (photo) {
                return {
                  id: photo.id,
                  name: photo.name,
                  caption: photo.caption,
                  dataUrl: photo.dataUrl,
                  width: photo.width,
                  height: photo.height,
                  addedAt: photo.addedAt
                };
              })
            };
          })
        };
      })
    };
    return report;
  }

  function toPlainText(report) {
    if (!isPlainObject(report)) {
      return '';
    }
    const lines = [];
    lines.push(report.title || 'Move-In Condition Report');
    lines.push('Generated: ' + (report.generatedAt || ''));
    lines.push('Inspection started: ' + (report.startedAt || ''));
    lines.push('Property: ' + (report.propertyLabel || 'Not entered'));
    lines.push('Move-in date: ' + (report.moveInDate || 'Not entered'));
    lines.push('Record ID: ' + (report.inspectionId || ''));
    lines.push('');

    const summary = report.summary || {};
    const counts = summary.counts || {};
    lines.push('Summary: ' + (summary.ratedItems || 0) + ' of ' + (summary.totalItems || 0) + ' checks rated (' + (summary.percentRated || 0) + '%).');
    lines.push('Conditions: Good ' + (counts.good || 0) + ', Fair ' + (counts.fair || 0) + ', Poor ' + (counts.poor || 0) + ', Damaged ' + (counts.damaged || 0) + ', N/A ' + (counts.na || 0) + '.');
    lines.push('Notes: ' + (summary.noteCount || 0) + ' | Photos: ' + (summary.photoCount || 0));

    if (report.notes) {
      lines.push('');
      lines.push('Overall notes:');
      lines.push(report.notes);
    }

    (report.rooms || []).forEach(function (room) {
      lines.push('');
      lines.push(String(room.name || 'Room').toUpperCase());
      (room.items || []).forEach(function (item) {
        lines.push('- ' + item.label + ': ' + (item.ratingLabel || ratingLabel(item.rating)));
        if (item.note && item.note.trim()) {
          lines.push('  Note: ' + item.note);
        }
        (item.photos || []).forEach(function (photo, index) {
          const caption = photo.caption && photo.caption.trim() ? ' - ' + photo.caption.trim() : '';
          lines.push('  Photo ' + (index + 1) + caption + ' (added ' + photo.addedAt + ')');
        });
      });
    });

    lines.push('');
    lines.push('Disclaimer: ' + (report.disclaimer || DISCLAIMER));
    return lines.join('\n');
  }

  function serializeInspection(inspection) {
    return JSON.stringify(inspection);
  }

  function parseInspection(input, now) {
    let raw = input;
    if (typeof input === 'string') {
      try {
        raw = JSON.parse(input);
      } catch (error) {
        throw new Error('This file is not valid JSON.');
      }
    }
    if (!isPlainObject(raw) || !Array.isArray(raw.rooms)) {
      throw new Error('This file does not contain an inspection record.');
    }

    const createdAt = isoNow(raw.startedAt || raw.createdAt || now);
    const inspection = {
      version: VERSION,
      id: typeof raw.inspectionId === 'string' && raw.inspectionId.trim()
        ? raw.inspectionId.trim().slice(0, 80)
        : (typeof raw.id === 'string' && raw.id.trim() ? raw.id.trim().slice(0, 80) : makeId('insp')),
      createdAt: createdAt,
      updatedAt: isoNow(raw.updatedAt || createdAt),
      propertyLabel: cleanText(raw.propertyLabel, MAX_PROPERTY_LENGTH),
      moveInDate: validDateOnly(raw.moveInDate) ? raw.moveInDate : '',
      notes: capText(raw.notes, MAX_NOTES_LENGTH),
      rooms: []
    };

    const roomIds = new Set();
    const photoIds = new Set();

    raw.rooms.slice(0, MAX_ROOMS).forEach(function (roomRaw, roomIndex) {
      if (!isPlainObject(roomRaw)) {
        return;
      }
      const room = {
        id: uniqueId(roomRaw.id, 'room', roomIds),
        name: cleanText(roomRaw.name, MAX_ROOM_NAME_LENGTH) || 'Room ' + (roomIndex + 1),
        items: []
      };
      const itemsRaw = Array.isArray(roomRaw.items) ? roomRaw.items : [];
      const itemIds = new Set();
      itemsRaw.slice(0, MAX_ITEMS_PER_ROOM).forEach(function (itemRaw, itemIndex) {
        if (!isPlainObject(itemRaw)) {
          return;
        }
        const item = {
          id: uniqueId(itemRaw.id, 'item', itemIds),
          label: cleanText(itemRaw.label, MAX_ITEM_LABEL_LENGTH) || 'Check ' + (itemIndex + 1),
          rating: isValidRating(itemRaw.rating) ? itemRaw.rating : '',
          note: capText(itemRaw.note, MAX_ITEM_NOTE_LENGTH),
          photos: []
        };
        const photosRaw = Array.isArray(itemRaw.photos) ? itemRaw.photos : [];
        photosRaw.slice(0, MAX_PHOTOS_PER_ITEM).forEach(function (photoRaw) {
          const photo = normalizePhoto(photoRaw, createdAt, photoIds);
          if (photo) {
            item.photos.push(photo);
          }
        });
        room.items.push(item);
      });
      inspection.rooms.push(room);
    });

    return inspection;
  }

  function reportFilename(generatedAt) {
    const date = isoNow(generatedAt);
    return 'move-in-report-' + date.slice(0, 10) + '.json';
  }

  return {
    VERSION: VERSION,
    REPORT_FORMAT: REPORT_FORMAT,
    CONDITIONS: CONDITIONS,
    DISCLAIMER: DISCLAIMER,
    MAX_PHOTOS_PER_ITEM: MAX_PHOTOS_PER_ITEM,
    MAX_PROPERTY_LENGTH: MAX_PROPERTY_LENGTH,
    MAX_NOTES_LENGTH: MAX_NOTES_LENGTH,
    MAX_ROOM_NAME_LENGTH: MAX_ROOM_NAME_LENGTH,
    MAX_ITEM_LABEL_LENGTH: MAX_ITEM_LABEL_LENGTH,
    MAX_ITEM_NOTE_LENGTH: MAX_ITEM_NOTE_LENGTH,
    MAX_CAPTION_LENGTH: MAX_CAPTION_LENGTH,
    defaultRooms: defaultRooms,
    createInspection: createInspection,
    findRoom: findRoom,
    findItem: findItem,
    addRoom: addRoom,
    removeRoom: removeRoom,
    addItem: addItem,
    removeItem: removeItem,
    setRating: setRating,
    setNote: setNote,
    addPhoto: addPhoto,
    setPhotoCaption: setPhotoCaption,
    removePhoto: removePhoto,
    summarize: summarize,
    buildReport: buildReport,
    toPlainText: toPlainText,
    serializeInspection: serializeInspection,
    parseInspection: parseInspection,
    reportFilename: reportFilename,
    isValidRating: isValidRating,
    ratingLabel: ratingLabel
  };
});
