(function () {
  'use strict';

  const Logic = window.InspectionLogic;
  const STORAGE_KEY = 'asdale.move-in-inspection.v1';
  const MAX_STORAGE_CHARS = 4000000;
  const WARN_STORAGE_CHARS = 3200000;
  const MAX_FILE_BYTES = 20 * 1024 * 1024;
  const MAX_IMAGE_DIMENSION = 1200;
  const PHOTO_QUALITY = 0.72;

  const appShell = document.getElementById('appShell');
  const reportView = document.getElementById('reportView');
  const reportContent = document.getElementById('reportContent');
  const announcer = document.getElementById('announcer');
  const propertyInput = document.getElementById('propertyLabel');
  const moveInDateInput = document.getElementById('moveInDate');
  const overallNotesInput = document.getElementById('overallNotes');
  const saveStatus = document.getElementById('saveStatus');
  const progressRing = document.getElementById('progressRing');
  const progressPercent = document.getElementById('progressPercent');
  const progressHeading = document.getElementById('progressHeading');
  const progressDetail = document.getElementById('progressDetail');
  const countChips = document.getElementById('countChips');
  const roomNav = document.getElementById('roomNav');
  const roomPanel = document.getElementById('roomPanel');
  const addRoomForm = document.getElementById('addRoomForm');
  const newRoomName = document.getElementById('newRoomName');
  const roomFormMessage = document.getElementById('roomFormMessage');
  const restoreButton = document.getElementById('restoreButton');
  const restoreFile = document.getElementById('restoreFile');
  const startOverButton = document.getElementById('startOver');
  const openReportButton = document.getElementById('openReport');
  const backToInspectionButton = document.getElementById('backToInspection');
  const printReportButton = document.getElementById('printReport');
  const exportJsonMain = document.getElementById('exportJsonMain');
  const exportJsonReport = document.getElementById('exportJsonReport');
  const saveNowButton = document.getElementById('saveNow');

  const dateTimeFormat = new Intl.DateTimeFormat(undefined, { dateStyle: 'medium', timeStyle: 'short' });
  const dateOnlyFormat = new Intl.DateTimeFormat(undefined, { dateStyle: 'medium' });
  const photoTimeFormat = new Intl.DateTimeFormat(undefined, { month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' });

  let inspection;
  let selectedRoomId = null;
  let saveTimer = null;
  let lastSavedAt = null;
  let storageWarning = '';
  let reportReturnFocus = null;

  function el(tag, attributes, children) {
    const node = document.createElement(tag);
    if (attributes) {
      Object.keys(attributes).forEach(function (key) {
        const value = attributes[key];
        if (value === undefined || value === null || value === false) {
          return;
        }
        if (key === 'text') {
          node.textContent = value;
        } else if (key === 'class') {
          node.className = value;
        } else if (key === 'checked') {
          node.checked = Boolean(value);
        } else if (key === 'dataset') {
          Object.keys(value).forEach(function (dataKey) {
            node.dataset[dataKey] = value[dataKey];
          });
        } else {
          node.setAttribute(key, value === true ? '' : String(value));
        }
      });
    }
    (children || []).forEach(function (child) {
      node.append(child);
    });
    return node;
  }

  function announce(message) {
    announcer.textContent = '';
    window.setTimeout(function () {
      announcer.textContent = message;
    }, 30);
  }

  function todayValue() {
    const now = new Date();
    const local = new Date(now.getTime() - now.getTimezoneOffset() * 60000);
    return local.toISOString().slice(0, 10);
  }

  function formatDateTime(value) {
    const date = new Date(value);
    if (isNaN(date.getTime())) {
      return 'Unknown time';
    }
    return dateTimeFormat.format(date);
  }

  function formatPhotoTime(value) {
    const date = new Date(value);
    if (isNaN(date.getTime())) {
      return 'Time not recorded';
    }
    return photoTimeFormat.format(date);
  }

  function formatMoveInDate(value) {
    if (!value) {
      return 'Not entered';
    }
    const date = new Date(value + 'T00:00:00');
    if (isNaN(date.getTime())) {
      return value;
    }
    return dateOnlyFormat.format(date);
  }

  function loadInspection() {
    let raw = null;
    try {
      raw = localStorage.getItem(STORAGE_KEY);
    } catch (error) {
      storageWarning = 'This browser is blocking local storage. Export JSON to keep your record.';
      return Logic.createInspection({ moveInDate: todayValue() });
    }
    if (!raw) {
      return Logic.createInspection({ moveInDate: todayValue() });
    }
    try {
      const loaded = Logic.parseInspection(raw);
      lastSavedAt = new Date();
      return loaded;
    } catch (error) {
      try {
        localStorage.setItem(STORAGE_KEY + '.unreadable', raw);
      } catch (backupError) {
        storageWarning = 'Saved data could not be read. A fresh inspection is open.';
      }
      if (!storageWarning) {
        storageWarning = 'Saved data could not be read. A fresh inspection is open. The old data was kept aside.';
      }
      return Logic.createInspection({ moveInDate: todayValue() });
    }
  }

  function scheduleSave() {
    if (saveStatus) {
      saveStatus.textContent = 'Unsaved changes';
      saveStatus.classList.remove('is-error', 'is-warning');
    }
    if (saveTimer) {
      window.clearTimeout(saveTimer);
    }
    saveTimer = window.setTimeout(function () {
      saveNow(false);
    }, 450);
  }

  function saveNow(manual) {
    if (saveTimer) {
      window.clearTimeout(saveTimer);
      saveTimer = null;
    }
    inspection.updatedAt = new Date().toISOString();
    try {
      const serialized = Logic.serializeInspection(inspection);
      localStorage.setItem(STORAGE_KEY, serialized);
      lastSavedAt = new Date();
      storageWarning = '';
      saveStatus.classList.remove('is-error');
      if (serialized.length > WARN_STORAGE_CHARS) {
        saveStatus.textContent = 'Saved, but this browser is getting full. Export JSON soon.';
        saveStatus.classList.add('is-warning');
      } else {
        saveStatus.textContent = 'Saved on this device at ' + dateTimeFormat.format(lastSavedAt);
        saveStatus.classList.remove('is-warning');
      }
      if (manual) {
        announce('Saved in this browser.');
      }
      return true;
    } catch (error) {
      saveStatus.textContent = 'Could not save. Export JSON now to keep your work.';
      saveStatus.classList.remove('is-warning');
      saveStatus.classList.add('is-error');
      announce('Could not save in this browser. Export a JSON backup now.');
      return false;
    }
  }

  function renderDetails() {
    propertyInput.value = inspection.propertyLabel || '';
    moveInDateInput.value = inspection.moveInDate || '';
    overallNotesInput.value = inspection.notes || '';
  }

  function renderSaveStatus() {
    saveStatus.classList.remove('is-error', 'is-warning');
    if (storageWarning) {
      saveStatus.textContent = storageWarning;
      saveStatus.classList.add('is-error');
    } else if (lastSavedAt) {
      saveStatus.textContent = 'Saved on this device at ' + dateTimeFormat.format(lastSavedAt);
    } else {
      saveStatus.textContent = 'Changes save in this browser as you go';
    }
  }

  function renderProgressSummary(summary) {
    progressRing.style.setProperty('--progress', summary.percentRated + '%');
    progressRing.setAttribute('aria-label', summary.ratedItems + ' of ' + summary.totalItems + ' checks rated, ' + summary.percentRated + ' percent');
    progressPercent.textContent = summary.percentRated + '%';
    progressHeading.textContent = summary.ratedItems + ' of ' + summary.totalItems + ' checks rated';
    if (summary.totalItems > 0 && summary.ratedItems === summary.totalItems) {
      progressDetail.textContent = 'Every check has a rating. Review the report before you print or download it.';
    } else if (summary.ratedItems > 0) {
      progressDetail.textContent = 'Keep going room by room. Your work saves in this browser as you type.';
    } else {
      progressDetail.textContent = 'Start with any room. Your work saves in this browser as you go.';
    }

    const chips = Logic.CONDITIONS.map(function (condition) {
      return el('li', { class: 'count-chip' }, [
        condition.label + ' ',
        el('strong', null, [String(summary.counts[condition.value])])
      ]);
    });
    chips.push(el('li', { class: 'count-chip' }, ['Notes ', el('strong', null, [String(summary.noteCount)])]));
    chips.push(el('li', { class: 'count-chip' }, ['Photos ', el('strong', null, [String(summary.photoCount)])]));
    countChips.replaceChildren.apply(countChips, chips);
  }

  function updateRoomTabCounts(summary) {
    roomNav.querySelectorAll('.room-tab').forEach(function (button) {
      const roomSummary = summary.rooms.find(function (room) {
        return room.id === button.dataset.roomId;
      });
      if (!roomSummary) {
        return;
      }
      const count = button.querySelector('.room-tab-count');
      if (count) {
        count.textContent = roomSummary.rated + '/' + roomSummary.total;
      }
    });
  }

  function updateRoomMeta(summary) {
    const meta = roomPanel.querySelector('.room-meta');
    if (!meta) {
      return;
    }
    const roomSummary = summary.rooms.find(function (room) {
      return room.id === selectedRoomId;
    });
    if (roomSummary) {
      meta.textContent = roomSummary.rated + ' of ' + roomSummary.total + ' checks rated';
    }
  }

  function refreshSummaryUI() {
    const summary = Logic.summarize(inspection);
    renderProgressSummary(summary);
    updateRoomTabCounts(summary);
    updateRoomMeta(summary);
  }

  function renderProgress() {
    renderProgressSummary(Logic.summarize(inspection));
  }

  function renderRoomNav() {
    if (!inspection.rooms.some(function (room) {
      return room.id === selectedRoomId;
    })) {
      selectedRoomId = inspection.rooms.length ? inspection.rooms[0].id : null;
    }

    roomNav.replaceChildren();
    if (!inspection.rooms.length) {
      roomNav.append(el('p', { class: 'hint' }, ['No rooms yet. Add one below to begin.']));
      return;
    }

    const summary = Logic.summarize(inspection);
    inspection.rooms.forEach(function (room) {
      const roomSummary = summary.rooms.find(function (entry) {
        return entry.id === room.id;
      });
      const button = el('button', {
        type: 'button',
        class: 'room-tab',
        'data-room-id': room.id
      }, [
        el('span', { class: 'room-tab-name' }, [room.name]),
        el('span', { class: 'room-tab-count' }, [roomSummary.rated + '/' + roomSummary.total])
      ]);
      if (room.id === selectedRoomId) {
        button.setAttribute('aria-current', 'true');
      }
      roomNav.append(button);
    });
  }

  function selectRoom(roomId, moveFocus) {
    selectedRoomId = roomId;
    roomNav.querySelectorAll('.room-tab').forEach(function (button) {
      if (button.dataset.roomId === roomId) {
        button.setAttribute('aria-current', 'true');
      } else {
        button.removeAttribute('aria-current');
      }
    });
    renderRoomPanel(moveFocus ? 'roomTitle' : null);
  }

  function renderRoomPanel(focusId) {
    roomPanel.replaceChildren();
    if (!inspection.rooms.length) {
      const empty = el('div', { class: 'room-card' }, [
        el('div', { class: 'empty-room' }, [
          el('h2', null, ['No rooms yet']),
          el('p', null, ['Add a room to start your walk-through.']),
          el('button', { type: 'button', class: 'btn btn-primary', 'data-action': 'focus-add-room' }, ['Add a room'])
        ])
      ]);
      roomPanel.append(empty);
      return;
    }

    if (!Logic.findRoom(inspection, selectedRoomId)) {
      selectedRoomId = inspection.rooms[0].id;
    }
    const room = Logic.findRoom(inspection, selectedRoomId);
    const roomIndex = inspection.rooms.findIndex(function (entry) {
      return entry.id === room.id;
    });
    const summary = Logic.summarize(inspection);
    const roomSummary = summary.rooms.find(function (entry) {
      return entry.id === room.id;
    });

    const card = el('div', { class: 'room-card' });
    const title = el('h2', { id: 'roomTitle', class: 'room-title', tabindex: '-1' }, [room.name]);
    const meta = el('p', { class: 'room-meta', 'data-room-id': room.id }, [
      roomSummary.rated + ' of ' + roomSummary.total + ' checks rated'
    ]);
    const deleteButton = el('button', {
      type: 'button',
      class: 'btn btn-danger-quiet btn-small',
      'data-action': 'remove-room',
      'data-room-id': room.id
    }, ['Delete room']);
    if (inspection.rooms.length <= 1) {
      deleteButton.disabled = true;
      deleteButton.title = 'Keep at least one room in the inspection.';
    }
    const header = el('div', { class: 'room-header' }, [
      el('div', null, [title, meta]),
      el('div', { class: 'room-actions' }, [deleteButton])
    ]);
    card.append(header);

    if (!room.items.length) {
      card.append(el('div', { class: 'empty-room', style: 'margin-top:18px' }, [
        el('p', null, ['No checks in this room yet. Add one below for anything you want to record.'])
      ]));
    } else {
      const list = el('div', { class: 'check-list' });
      room.items.forEach(function (item, itemIndex) {
        list.append(buildItemCard(room, item, roomIndex, itemIndex));
      });
      card.append(list);
    }

    const addForm = el('form', { class: 'add-check-form', 'data-room-id': room.id });
    const inputId = 'newCheckInput';
    const input = el('input', {
      type: 'text',
      id: inputId,
      name: 'itemLabel',
      maxlength: String(Logic.MAX_ITEM_LABEL_LENGTH),
      placeholder: 'Add a check, e.g. Cracked tile near the tub',
      autocomplete: 'off'
    });
    addForm.append(
      el('label', { class: 'visually-hidden', for: inputId }, ['New check for ' + room.name]),
      input,
      el('button', { type: 'submit', class: 'btn btn-small' }, ['Add check']),
      el('p', { class: 'form-message', role: 'status' })
    );
    card.append(addForm);

    const previousRoom = inspection.rooms[roomIndex - 1];
    const nextRoom = inspection.rooms[roomIndex + 1];
    const previousButton = el('button', {
      type: 'button',
      class: 'btn btn-quiet btn-small',
      'data-action': 'previous-room',
      'data-room-id': previousRoom ? previousRoom.id : ''
    }, ['Previous room']);
    const nextButton = el('button', {
      type: 'button',
      class: 'btn btn-quiet btn-small',
      'data-action': 'next-room',
      'data-room-id': nextRoom ? nextRoom.id : ''
    }, ['Next room']);
    if (!previousRoom) {
      previousButton.disabled = true;
    }
    if (!nextRoom) {
      nextButton.disabled = true;
    }
    card.append(el('div', { class: 'room-footer-nav' }, [previousButton, nextButton]));

    roomPanel.append(card);

    if (focusId) {
      const target = document.getElementById(focusId);
      if (target) {
        target.focus();
      }
    }
  }

  function buildItemCard(room, item, roomIndex, itemIndex) {
    const titleId = 'check-title-' + roomIndex + '-' + itemIndex;
    const legendId = 'rating-legend-' + roomIndex + '-' + itemIndex;
    const card = el('article', { class: 'check-item', 'data-item-id': item.id });

    const head = el('div', { class: 'check-head' }, [
      el('h3', { class: 'check-title', id: titleId, tabindex: '-1' }, [item.label]),
      el('button', {
        type: 'button',
        class: 'text-button',
        'data-action': 'remove-item',
        'data-room-id': room.id,
        'data-item-id': item.id,
        'aria-label': 'Remove check: ' + item.label
      }, ['Remove'])
    ]);
    card.append(head);

    const fieldset = el('fieldset', {
      class: 'rating-fieldset',
      'aria-labelledby': titleId + ' ' + legendId
    });
    fieldset.append(el('legend', { id: legendId }, ['Condition']));
    const options = el('div', { class: 'rating-options' });
    Logic.CONDITIONS.forEach(function (condition) {
      const label = el('label', { class: 'rating-pill', 'data-rating': condition.value, title: condition.hint });
      const input = el('input', {
        type: 'radio',
        name: 'rating-' + roomIndex + '-' + itemIndex,
        value: condition.value,
        class: 'visually-hidden',
        'data-rating-input': 'true',
        'data-room-id': room.id,
        'data-item-id': item.id
      });
      if (item.rating === condition.value) {
        input.checked = true;
      }
      label.append(input, el('span', null, [condition.label]));
      options.append(label);
    });
    fieldset.append(options);
    card.append(fieldset);

    const noteId = 'note-' + roomIndex + '-' + itemIndex;
    const noteField = el('div', { class: 'note-field' });
    noteField.append(
      el('label', { for: noteId }, ['Note']),
      el('textarea', {
        id: noteId,
        rows: '2',
        maxlength: String(Logic.MAX_ITEM_NOTE_LENGTH),
        'data-note': 'true',
        'data-room-id': room.id,
        'data-item-id': item.id,
        placeholder: 'e.g. Three-inch crack near the tub; grout missing along the back edge.'
      }, [item.note || ''])
    );
    card.append(noteField);

    card.append(buildPhotoBlock(room, item, roomIndex, itemIndex));
    return card;
  }

  function buildPhotoBlock(room, item, roomIndex, itemIndex) {
    const block = el('div', { class: 'photo-block' });
    const heading = el('p', { class: 'photo-heading' }, [
      'Photos (' + item.photos.length + '/' + Logic.MAX_PHOTOS_PER_ITEM + ')'
    ]);
    const head = el('div', { class: 'photo-head' }, [heading]);

    if (item.photos.length < Logic.MAX_PHOTOS_PER_ITEM) {
      const inputId = 'photo-input-' + roomIndex + '-' + itemIndex;
      const fileInput = el('input', {
        type: 'file',
        id: inputId,
        accept: 'image/*',
        multiple: true,
        class: 'visually-hidden',
        'data-photo-input': 'true',
        'data-room-id': room.id,
        'data-item-id': item.id
      });
      head.append(el('label', { class: 'photo-add', for: inputId }, ['Add photos', fileInput]));
    } else {
      head.append(el('span', { class: 'photo-note' }, ['Photo limit reached']));
    }
    block.append(head);

    if (item.photos.length) {
      const grid = el('div', { class: 'photo-grid' });
      item.photos.forEach(function (photo, photoIndex) {
        const captionId = 'caption-' + roomIndex + '-' + itemIndex + '-' + photoIndex;
        const figure = el('figure', { class: 'photo-card' });
        const image = el('img', {
          src: photo.dataUrl,
          alt: photo.caption ? 'Photo: ' + photo.caption : 'Photo of ' + item.label,
          width: String(photo.width || ''),
          height: String(photo.height || '')
        });
        const captionField = el('div', { class: 'photo-caption' });
        captionField.append(
          el('label', { class: 'visually-hidden', for: captionId }, ['Caption for photo ' + (photoIndex + 1) + ' of ' + item.label]),
          el('input', {
            type: 'text',
            id: captionId,
            maxlength: String(Logic.MAX_CAPTION_LENGTH),
            placeholder: 'Add a caption',
            value: photo.caption || '',
            'data-caption': 'true',
            'data-room-id': room.id,
            'data-item-id': item.id,
            'data-photo-id': photo.id
          })
        );
        const meta = el('div', { class: 'photo-meta' }, [
          el('span', { class: 'photo-time', title: formatDateTime(photo.addedAt) }, [formatPhotoTime(photo.addedAt)]),
          el('button', {
            type: 'button',
            class: 'photo-remove',
            'data-action': 'remove-photo',
            'data-room-id': room.id,
            'data-item-id': item.id,
            'data-photo-id': photo.id,
            'aria-label': 'Remove photo ' + (photoIndex + 1) + ' from ' + item.label
          }, ['Remove'])
        ]);
        figure.append(image, captionField, meta);
        grid.append(figure);
      });
      block.append(grid);
    }

    block.append(el('p', { class: 'photo-note' }, [
      'Photos are resized and kept in this browser only. They never leave this device.'
    ]));
    return block;
  }

  function loadImage(file) {
    return new Promise(function (resolve, reject) {
      const url = URL.createObjectURL(file);
      const image = new Image();
      image.onload = function () {
        URL.revokeObjectURL(url);
        resolve(image);
      };
      image.onerror = function () {
        URL.revokeObjectURL(url);
        reject(new Error('Image could not be read.'));
      };
      image.src = url;
    });
  }

  function preparePhoto(file) {
    if (!file.type || file.type.indexOf('image/') !== 0) {
      return Promise.reject(new Error('Not an image.'));
    }
    if (file.size > MAX_FILE_BYTES) {
      return Promise.reject(new Error('Image is too large.'));
    }
    return loadImage(file).then(function (image) {
      const sourceWidth = image.naturalWidth || image.width;
      const sourceHeight = image.naturalHeight || image.height;
      if (!sourceWidth || !sourceHeight) {
        throw new Error('Image has no size.');
      }
      const scale = Math.min(1, MAX_IMAGE_DIMENSION / Math.max(sourceWidth, sourceHeight));
      const width = Math.max(1, Math.round(sourceWidth * scale));
      const height = Math.max(1, Math.round(sourceHeight * scale));
      const canvas = document.createElement('canvas');
      canvas.width = width;
      canvas.height = height;
      const context = canvas.getContext('2d');
      if (!context) {
        throw new Error('Image could not be processed.');
      }
      context.fillStyle = '#ffffff';
      context.fillRect(0, 0, width, height);
      context.drawImage(image, 0, 0, width, height);
      const dataUrl = canvas.toDataURL('image/jpeg', PHOTO_QUALITY);
      if (dataUrl.indexOf('data:image/jpeg;base64,') !== 0) {
        throw new Error('Image could not be converted.');
      }
      return {
        name: file.name || 'Photo',
        dataUrl: dataUrl,
        width: width,
        height: height
      };
    });
  }

  function handlePhotoInput(input) {
    const roomId = input.dataset.roomId;
    const itemId = input.dataset.itemId;
    const files = Array.prototype.slice.call(input.files || []);
    input.value = '';
    if (!files.length) {
      return;
    }
    const room = Logic.findRoom(inspection, roomId);
    const item = Logic.findItem(room, itemId);
    if (!room || !item) {
      return;
    }
    const remaining = Logic.MAX_PHOTOS_PER_ITEM - item.photos.length;
    if (remaining <= 0) {
      announce('This check already has the maximum of ' + Logic.MAX_PHOTOS_PER_ITEM + ' photos.');
      return;
    }
    const chosen = files.slice(0, remaining);
    if (files.length > remaining) {
      announce('Only ' + remaining + ' more photo' + (remaining === 1 ? '' : 's') + ' can be added to this check.');
    }

    let added = 0;
    let failed = 0;
    let full = false;
    const sequence = chosen.reduce(function (chain, file) {
      return chain.then(function () {
        if (full) {
          return null;
        }
        return preparePhoto(file).then(function (photo) {
          const estimated = Logic.serializeInspection(inspection).length + photo.dataUrl.length;
          if (estimated > MAX_STORAGE_CHARS) {
            full = true;
            failed += 1;
            return null;
          }
          const stored = Logic.addPhoto(inspection, roomId, itemId, photo);
          if (stored) {
            added += 1;
          } else {
            failed += 1;
          }
          return null;
        }).catch(function () {
          failed += 1;
          return null;
        });
      });
    }, Promise.resolve());

    sequence.then(function () {
      if (added > 0) {
        renderRoomPanel(null);
        refreshSummaryUI();
        scheduleSave();
        announce(added + ' photo' + (added === 1 ? '' : 's') + ' added to ' + item.label + '.');
      }
      if (full) {
        announce('Browser storage is nearly full. Export JSON and remove a few photos before adding more.');
      } else if (failed > 0 && added === 0) {
        announce('That photo could not be added. Choose a JPG, PNG, or WebP image under 20 MB.');
      } else if (failed > 0) {
        announce(failed + ' photo' + (failed === 1 ? '' : 's') + ' could not be added.');
      }
    }).catch(function () {
      announce('The photo could not be added.');
    });
  }

  function handleRatingChange(target) {
    try {
      const item = Logic.setRating(inspection, target.dataset.roomId, target.dataset.itemId, target.value);
      if (item) {
        refreshSummaryUI();
        scheduleSave();
      }
    } catch (error) {
      announce('That condition could not be saved.');
    }
  }

  function downloadJson() {
    saveNow(false);
    const report = Logic.buildReport(inspection, { generatedAt: new Date().toISOString() });
    const blob = new Blob([JSON.stringify(report, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = Logic.reportFilename(report.generatedAt);
    document.body.append(link);
    link.click();
    link.remove();
    window.setTimeout(function () {
      URL.revokeObjectURL(url);
    }, 1500);
    announce('JSON report downloaded.');
  }

  function renderReport(report) {
    reportContent.replaceChildren();

    const header = el('header', { class: 'report-header' }, [
      el('p', { class: 'report-kicker' }, ['Rental move-in record']),
      el('h1', { class: 'report-title', id: 'reportTitle', tabindex: '-1' }, [report.title]),
      el('p', { class: 'report-property' }, [report.propertyLabel || 'Property not entered']),
      el('p', { class: 'report-generated' }, ['Generated ' + formatDateTime(report.generatedAt)])
    ]);
    reportContent.append(header);

    const meta = el('dl', { class: 'report-meta' });
    [
      ['Record ID', report.inspectionId],
      ['Inspection started', formatDateTime(report.startedAt)],
      ['Last updated', formatDateTime(report.updatedAt)],
      ['Move-in date', formatMoveInDate(report.moveInDate)]
    ].forEach(function (entry) {
      const wrapper = el('div', null, [
        el('dt', null, [entry[0]]),
        el('dd', null, [entry[1]])
      ]);
      meta.append(wrapper);
    });
    reportContent.append(meta);

    const summary = report.summary;
    const summarySection = el('section', { class: 'report-summary', 'aria-labelledby': 'reportSummaryTitle' }, [
      el('h2', { id: 'reportSummaryTitle' }, ['Summary']),
      el('p', { class: 'report-summary-line' }, [
        el('strong', null, [summary.ratedItems + ' of ' + summary.totalItems]),
        ' checks rated (' + summary.percentRated + '%). ' + summary.noteCount + ' notes, ' + summary.photoCount + ' photos.'
      ])
    ]);
    const countList = el('ul', { class: 'report-counts' });
    Logic.CONDITIONS.forEach(function (condition) {
      countList.append(el('li', null, [condition.label + ': ' + summary.counts[condition.value]]));
    });
    summarySection.append(countList);
    reportContent.append(summarySection);

    if (report.notes && report.notes.trim()) {
      reportContent.append(el('section', { class: 'report-overall-notes' }, [
        el('h2', null, ['Overall notes']),
        el('p', null, [report.notes])
      ]));
    }

    if (!report.rooms.length) {
      reportContent.append(el('p', { class: 'report-empty' }, ['No rooms have been added to this inspection.']));
    }

    report.rooms.forEach(function (room) {
      const roomSummary = summary.rooms.find(function (entry) {
        return entry.id === room.id;
      });
      const section = el('section', { class: 'report-room' }, [
        el('h2', null, [room.name]),
        el('p', { class: 'report-room-meta' }, [
          roomSummary ? roomSummary.rated + ' of ' + roomSummary.total + ' checks rated' : room.items.length + ' checks'
        ])
      ]);
      if (!room.items.length) {
        section.append(el('p', { class: 'report-empty' }, ['No checks recorded in this room.']));
      }
      room.items.forEach(function (item) {
        const article = el('article', { class: 'report-item' });
        const badge = el('span', {
          class: 'rating-badge',
          'data-rating': item.rating || ''
        }, [item.ratingLabel]);
        article.append(el('div', { class: 'report-item-head' }, [
          el('h3', null, [item.label]),
          badge
        ]));
        if (item.note && item.note.trim()) {
          article.append(el('p', { class: 'report-note' }, [item.note]));
        }
        if (item.photos.length) {
          const grid = el('div', { class: 'report-photos' });
          item.photos.forEach(function (photo) {
            const figure = el('figure', { class: 'report-photo' });
            figure.append(
              el('img', {
                src: photo.dataUrl,
                alt: photo.caption ? 'Photo: ' + photo.caption : 'Photo of ' + item.label
              }),
              el('figcaption', null, [
                photo.caption && photo.caption.trim() ? photo.caption : 'No caption',
                el('time', { datetime: photo.addedAt }, [formatDateTime(photo.addedAt)])
              ])
            );
            grid.append(figure);
          });
          article.append(grid);
        }
        section.append(article);
      });
      reportContent.append(section);
    });

    reportContent.append(el('p', { class: 'report-disclaimer' }, [report.disclaimer]));
    reportContent.append(el('p', { class: 'report-credit' }, [
      'Prepared with Move-In Record by Asdale Dynamics, LLC. Keep this report and the JSON backup with your lease papers.'
    ]));
  }

  function openReportView() {
    saveNow(false);
    const report = Logic.buildReport(inspection, { generatedAt: new Date().toISOString() });
    renderReport(report);
    reportReturnFocus = document.activeElement;
    appShell.hidden = true;
    reportView.hidden = false;
    document.body.classList.add('report-open');
    window.scrollTo(0, 0);
    const title = document.getElementById('reportTitle');
    if (title) {
      title.focus();
    }
  }

  function closeReportView() {
    reportView.hidden = true;
    appShell.hidden = false;
    document.body.classList.remove('report-open');
    if (reportReturnFocus && typeof reportReturnFocus.focus === 'function') {
      reportReturnFocus.focus();
    }
    reportReturnFocus = null;
  }

  function restoreBackup(file) {
    if (!file) {
      return;
    }
    file.text().then(function (text) {
      let restored;
      try {
        restored = Logic.parseInspection(text);
      } catch (error) {
        announce('That backup could not be read.');
        window.alert('That backup could not be restored: ' + error.message);
        return;
      }
      const label = restored.propertyLabel || 'this inspection';
      if (!window.confirm('Restore "' + label + '"? This replaces the record currently open.')) {
        return;
      }
      inspection = restored;
      selectedRoomId = inspection.rooms.length ? inspection.rooms[0].id : null;
      renderAll();
      saveNow(false);
      announce('Backup restored.');
    }).catch(function () {
      announce('That file could not be read.');
      window.alert('That file could not be read.');
    });
  }

  function renderAll() {
    renderDetails();
    renderRoomNav();
    renderRoomPanel(null);
    renderProgress();
    renderSaveStatus();
  }

  roomNav.addEventListener('click', function (event) {
    const button = event.target.closest('.room-tab');
    if (!button) {
      return;
    }
    selectRoom(button.dataset.roomId, false);
  });

  roomPanel.addEventListener('change', function (event) {
    const target = event.target;
    if (target.matches('input[type="radio"][data-rating-input]')) {
      handleRatingChange(target);
    } else if (target.matches('input[type="file"][data-photo-input]')) {
      handlePhotoInput(target);
    }
  });

  roomPanel.addEventListener('input', function (event) {
    const target = event.target;
    if (target.matches('textarea[data-note]')) {
      const item = Logic.setNote(inspection, target.dataset.roomId, target.dataset.itemId, target.value);
      if (item) {
        refreshSummaryUI();
        scheduleSave();
      }
    } else if (target.matches('input[data-caption]')) {
      const photo = Logic.setPhotoCaption(inspection, target.dataset.roomId, target.dataset.itemId, target.dataset.photoId, target.value);
      if (photo) {
        scheduleSave();
      }
    }
  });

  roomPanel.addEventListener('click', function (event) {
    const button = event.target.closest('button[data-action]');
    if (!button) {
      return;
    }
    const action = button.dataset.action;
    const roomId = button.dataset.roomId;
    const itemId = button.dataset.itemId;
    const photoId = button.dataset.photoId;

    if (action === 'remove-photo') {
      const item = Logic.findItem(Logic.findRoom(inspection, roomId), itemId);
      if (Logic.removePhoto(inspection, roomId, itemId, photoId)) {
        renderRoomPanel(null);
        refreshSummaryUI();
        scheduleSave();
        announce('Photo removed from ' + (item ? item.label : 'this check') + '.');
      }
    } else if (action === 'remove-item') {
      const item = Logic.findItem(Logic.findRoom(inspection, roomId), itemId);
      if (!item) {
        return;
      }
      if (window.confirm('Remove "' + item.label + '" from this room?')) {
        Logic.removeItem(inspection, roomId, itemId);
        renderRoomPanel('roomTitle');
        refreshSummaryUI();
        scheduleSave();
        announce('Check removed.');
      }
    } else if (action === 'remove-room') {
      const room = Logic.findRoom(inspection, roomId);
      if (!room) {
        return;
      }
      if (!window.confirm('Delete the room "' + room.name + '" and all of its checks?')) {
        return;
      }
      const index = inspection.rooms.findIndex(function (entry) {
        return entry.id === roomId;
      });
      if (!Logic.removeRoom(inspection, roomId)) {
        announce('Keep at least one room in the inspection.');
        return;
      }
      const nextRoom = inspection.rooms[Math.min(index, inspection.rooms.length - 1)];
      selectedRoomId = nextRoom ? nextRoom.id : null;
      renderRoomNav();
      renderRoomPanel('roomTitle');
      refreshSummaryUI();
      scheduleSave();
      announce('Room deleted.');
    } else if (action === 'previous-room' || action === 'next-room') {
      if (roomId) {
        selectRoom(roomId, true);
      }
    } else if (action === 'focus-add-room') {
      newRoomName.focus();
    }
  });

  roomPanel.addEventListener('submit', function (event) {
    const form = event.target.closest('.add-check-form');
    if (!form) {
      return;
    }
    event.preventDefault();
    const input = form.querySelector('input[name="itemLabel"]');
    const message = form.querySelector('.form-message');
    const roomId = form.dataset.roomId;
    const room = Logic.findRoom(inspection, roomId);
    const label = input ? input.value : '';
    const item = Logic.addItem(inspection, roomId, label);
    if (!item) {
      if (message) {
        message.textContent = label.trim()
          ? 'That check is already in this room. Try a different wording.'
          : 'Enter a short name for the check first.';
      }
      if (input) {
        input.focus();
      }
      return;
    }
    if (message) {
      message.textContent = '';
    }
    const roomIndex = inspection.rooms.findIndex(function (entry) {
      return entry.id === roomId;
    });
    const itemIndex = room.items.length - 1;
    renderRoomPanel('check-title-' + roomIndex + '-' + itemIndex);
    refreshSummaryUI();
    scheduleSave();
    announce('Check added to ' + (room ? room.name : 'this room') + '.');
  });

  addRoomForm.addEventListener('submit', function (event) {
    event.preventDefault();
    const room = Logic.addRoom(inspection, newRoomName.value);
    if (!room) {
      roomFormMessage.textContent = newRoomName.value.trim()
        ? 'That room name is already in the list.'
        : 'Enter a room name first.';
      newRoomName.focus();
      return;
    }
    roomFormMessage.textContent = '';
    newRoomName.value = '';
    selectedRoomId = room.id;
    renderRoomNav();
    renderRoomPanel('roomTitle');
    refreshSummaryUI();
    scheduleSave();
    announce('Room added: ' + room.name + '.');
  });

  newRoomName.addEventListener('input', function () {
    roomFormMessage.textContent = '';
  });

  propertyInput.addEventListener('input', function () {
    inspection.propertyLabel = propertyInput.value.slice(0, Logic.MAX_PROPERTY_LENGTH);
    scheduleSave();
  });

  propertyInput.addEventListener('blur', function () {
    inspection.propertyLabel = propertyInput.value.trim();
    propertyInput.value = inspection.propertyLabel;
    scheduleSave();
  });

  moveInDateInput.addEventListener('change', function () {
    inspection.moveInDate = moveInDateInput.value;
    scheduleSave();
  });

  overallNotesInput.addEventListener('input', function () {
    inspection.notes = overallNotesInput.value.slice(0, Logic.MAX_NOTES_LENGTH);
    scheduleSave();
  });

  saveNowButton.addEventListener('click', function () {
    saveNow(true);
  });

  exportJsonMain.addEventListener('click', downloadJson);
  exportJsonReport.addEventListener('click', downloadJson);
  openReportButton.addEventListener('click', openReportView);
  backToInspectionButton.addEventListener('click', closeReportView);
  printReportButton.addEventListener('click', function () {
    window.print();
  });

  restoreButton.addEventListener('click', function () {
    restoreFile.click();
  });

  restoreFile.addEventListener('change', function () {
    const file = restoreFile.files && restoreFile.files[0];
    restoreFile.value = '';
    restoreBackup(file);
  });

  startOverButton.addEventListener('click', function () {
    if (!window.confirm('Start a new inspection? This clears the current record from this browser. Export JSON first if you want to keep a copy.')) {
      return;
    }
    inspection = Logic.createInspection({ moveInDate: todayValue() });
    selectedRoomId = inspection.rooms.length ? inspection.rooms[0].id : null;
    try {
      localStorage.removeItem(STORAGE_KEY);
    } catch (error) {
      storageWarning = 'This browser is blocking local storage. Export JSON to keep your record.';
    }
    renderAll();
    saveNow(false);
    propertyInput.focus();
    announce('Started a new inspection.');
  });

  window.addEventListener('beforeunload', function () {
    if (saveTimer) {
      saveNow(false);
    }
  });

  document.addEventListener('visibilitychange', function () {
    if (document.visibilityState === 'hidden' && saveTimer) {
      saveNow(false);
    }
  });

  inspection = loadInspection();
  selectedRoomId = inspection.rooms.length ? inspection.rooms[0].id : null;
  renderAll();
})();
