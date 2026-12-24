(function() {
  var PRELOAD_SECONDS = 20;

  var rows = Array.from(document.querySelectorAll('tr[data-flac]'));
  if (!rows.length) {
    return;
  }

  var stopButton = document.getElementById('player-stop');
  var seekBar = document.getElementById('player-seek');
  var timeLabel = document.getElementById('player-time');

  var active = new Audio();
  var spare = new Audio();
  var currentRow = null;
  var preloadedRow = null;
  var dragging = false;

  function sourceFor(row) {
    if (active.canPlayType('audio/flac')) {
      return row.dataset.flac;
    }
    if (active.canPlayType('audio/ogg; codecs="vorbis"')) {
      return row.dataset.vorbis;
    }
    return row.dataset.mp3;
  }

  function load(audio, row) {
    audio.preload = 'auto';
    audio.src = sourceFor(row);
  }

  function unload(audio) {
    audio.pause();
    audio.removeAttribute('src');
    audio.load();
  }

  function setCurrentRow(row) {
    if (currentRow) {
      currentRow.classList.remove('table-success');
    }
    currentRow = row;
    dragging = false;
    if (row) {
      row.classList.add('table-success');
    }
  }

  function resume() {
    active.play().catch(function() {});
  }

  function stop() {
    setCurrentRow(null);
    preloadedRow = null;
    unload(active);
    unload(spare);
    render();
  }

  function play(row) {
    stop();
    setCurrentRow(row);
    load(active, row);
    resume();
    render();
  }

  function nextRow() {
    return rows[rows.indexOf(currentRow) + 1];
  }

  function playNext() {
    var row = nextRow();
    if (!row) {
      stop();
    } else if (row === preloadedRow && !spare.error) {
      var finished = active;
      active = spare;
      spare = finished;
      preloadedRow = null;
      setCurrentRow(row);
      unload(spare);
      resume();
      render();
    } else {
      play(row);
    }
  }

  function preloadNext() {
    var row = nextRow();
    if (row && !preloadedRow && active.duration - active.currentTime < PRELOAD_SECONDS) {
      preloadedRow = row;
      load(spare, row);
    }
  }

  function formatTime(seconds) {
    var total = Math.floor(seconds);
    var hours = Math.floor(total / 3600);
    var minutes = Math.floor(total / 60) % 60;
    var padded = [minutes, total % 60].map(function(value) {
      return String(value).padStart(2, '0');
    }).join(':');
    return hours ? hours + ':' + padded : padded;
  }

  function render() {
    var seekable = Boolean(currentRow) && isFinite(active.duration);

    seekBar.disabled = !seekable;
    seekBar.max = seekable ? active.duration : 1;
    if (!dragging) {
      seekBar.value = seekable ? active.currentTime : 0;
    }

    var position = dragging ? Number(seekBar.value) : active.currentTime;
    timeLabel.textContent = formatTime(position) + ' / ' + (seekable ? formatTime(active.duration) : '--:--');
    stopButton.disabled = !currentRow;
  }

  [active, spare].forEach(function(audio) {
    ['durationchange', 'seeking', 'timeupdate'].forEach(function(name) {
      audio.addEventListener(name, function() {
        if (audio === active) {
          render();
        }
      });
    });
    audio.addEventListener('timeupdate', function() {
      if (audio === active && currentRow) {
        preloadNext();
      }
    });
    audio.addEventListener('ended', function() {
      if (audio === active && currentRow) {
        playNext();
      }
    });
    audio.addEventListener('error', function() {
      if (audio === active && currentRow) {
        stop();
      }
    });
  });

  rows.forEach(function(row) {
    row.querySelector('.play-track').addEventListener('click', function(event) {
      event.preventDefault();
      play(row);
    });
  });

  stopButton.addEventListener('click', stop);
  seekBar.addEventListener('input', function() {
    dragging = true;
    render();
  });
  seekBar.addEventListener('change', function() {
    dragging = false;
    if (currentRow) {
      active.currentTime = Number(seekBar.value);
    }
    render();
  });

  render();
})();
