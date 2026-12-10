/*
 * タイトル画面と導入（メッセージウィンドウ）の表示。
 * 初回かどうかは js/game/pages/top.js が判定し、初回のときだけ window.ArgIntro.start() を呼ぶ。
 * タイトル：クリック or Enter / Space で導入へ。背景のノイズは、タイトル中だけ動く。
 * 導入：クリック or Enter / Space で次へ。文字を表示中にクリックすると、その行を全部表示する。Esc でスキップ。
 */
(function () {
    'use strict';

    var noiseTimer = null;

    // ---------- タイトル画面のノイズ（横にずれたスライス状のグリッチ） ----------
    function startNoise(canvas, reduceMotion) {
        var ctx = canvas.getContext('2d');

        function resize() {
            canvas.width = Math.ceil(window.innerWidth);
            canvas.height = Math.ceil(window.innerHeight);
        }

        // 横にずれた細いスライスを、画面の一部の帯の中にだけ出す
        var PALETTE = ['#00ffff', '#00ffff', '#ff00ff', '#ff2a2a', '#ffffff', '#0b6b3c', '#000000'];

        function draw() {
            var w = canvas.width;
            var h = canvas.height;
            ctx.clearRect(0, 0, w, h);
            var zones = Math.random() < 0.25 ? 0 : 1 + Math.floor(Math.random() * 3);
            for (var z = 0; z < zones; z++) {
                var zoneTop = Math.floor(Math.random() * h);
                var zoneH = 20 + Math.floor(Math.random() * 100);
                var streaks = 25 + Math.floor(Math.random() * 60);
                for (var i = 0; i < streaks; i++) {
                    var y = zoneTop + Math.floor(Math.random() * zoneH);
                    var rowH = 1 + Math.floor(Math.random() * 4);
                    var x = Math.floor(Math.random() * w);
                    var len = 20 + Math.floor(Math.random() * Math.min(260, w));
                    ctx.fillStyle = PALETTE[Math.floor(Math.random() * PALETTE.length)];
                    ctx.fillRect(x, y, len, rowH);
                    if (Math.random() < 0.4) {
                        ctx.fillRect(x + Math.floor((Math.random() - 0.5) * 30), y + rowH, len * 0.6, 1);
                    }
                }
            }
        }

        resize();
        draw();
        if (!reduceMotion) {
            noiseTimer = setInterval(draw, 90);
        }
        window.addEventListener('resize', resize);
    }

    function stopNoise() {
        clearInterval(noiseTimer);
        noiseTimer = null;
    }

    // ---------- 導入（メッセージウィンドウ） ----------
    function startOpening(root, reduceMotion) {
        var pages = Array.prototype.slice.call(root.querySelectorAll('.opening-page'));
        var next = root.querySelector('.opening-next');
        var skip = root.querySelector('.opening-skip');
        var CHAR_MS = 45;

        var current = 0;
        var target = null;
        var fullText = '';
        var shown = 0;
        var typing = false;
        var timer = null;

        function setReady(ready) {
            if (next) {
                next.classList.toggle('is-ready', ready);
            }
        }

        function finishLine() {
            clearTimeout(timer);
            typing = false;
            target.textContent = fullText;
            target.classList.remove('is-typing');
            setReady(true);
        }

        function tick() {
            if (!typing) {
                return;
            }
            shown += 1;
            target.textContent = fullText.slice(0, shown);
            if (shown < fullText.length) {
                timer = setTimeout(tick, CHAR_MS);
            } else {
                finishLine();
            }
        }

        function startPage(index) {
            pages.forEach(function (p, i) {
                p.classList.toggle('is-current', i === index);
                p.classList.remove('is-typing');
            });
            target = pages[index];
            fullText = target.textContent;
            setReady(false);

            if (reduceMotion) {
                target.textContent = fullText;
                setReady(true);
                return;
            }
            target.textContent = '';
            target.classList.add('is-typing');
            shown = 0;
            typing = true;
            tick();
        }

        function close() {
            clearTimeout(timer);
            root.hidden = true;
            document.body.style.overflow = '';
            document.removeEventListener('keydown', onKey);
        }

        function advance() {
            if (typing) {
                finishLine();
                return;
            }
            if (current < pages.length - 1) {
                current += 1;
                startPage(current);
            } else {
                close();
            }
        }

        function onKey(e) {
            if (e.key === 'Escape') {
                close();
            } else if (e.key === 'Enter' || e.key === ' ') {
                e.preventDefault();
                advance();
            }
        }

        root.classList.add('js');
        root.addEventListener('click', function (e) {
            if (skip && (e.target === skip || skip.contains(e.target))) {
                e.preventDefault();
                close();
                return;
            }
            advance();
        });

        root.hidden = false;
        document.body.style.overflow = 'hidden';
        document.addEventListener('keydown', onKey);
        if (pages.length > 0) {
            startPage(0);
        }
    }

    /**
     * タイトル → 導入の順に表示する。root は導入の要素、title はタイトル画面の要素。
     */
    function start(root, title) {
        document.documentElement.classList.add('js');
        var reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

        if (!title) {
            startOpening(root, reduceMotion);
            return;
        }

        // タイトルが出ている間は、導入を隠す
        root.hidden = true;
        title.hidden = false;
        var noiseCanvas = title.querySelector('.title-noise');
        if (noiseCanvas) {
            startNoise(noiseCanvas, reduceMotion);
        }

        var started = false;
        function startFromTitle() {
            if (started) {
                return;
            }
            started = true;
            stopNoise();
            title.hidden = true;
            document.removeEventListener('keydown', onTitleKey);
            startOpening(root, reduceMotion);
        }

        function onTitleKey(e) {
            if (e.key === 'Enter' || e.key === ' ') {
                e.preventDefault();
                startFromTitle();
            }
        }

        title.addEventListener('click', startFromTitle);
        document.addEventListener('keydown', onTitleKey);
    }

    window.ArgIntro = { start: start };
})();
