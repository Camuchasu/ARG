/*
 * 日記の腐敗4の効果音と、落ちて消えるカードの後片付け
 *
 * - 音声ファイルは使わず、Web Audioで合成する（外部素材なし）。
 * - ブラウザの仕様により、音は利用者が「効果音：オン」を押してから鳴る。
 * - 時間の割り当ては CSS の decay-sag（8.4秒）と合わせてある。
 *   沈みながら傾いて（0〜8秒）、8秒で一気に落ちて、ガタッと鳴って消える（8〜8.4秒）。
 * - js/game/pages/diary.js が日記を描いたあとに window.ArgDecaySound.init() を呼ぶ。
 */
(function () {
    'use strict';

    var FALL_START = 8000; // 最大まで傾いて、落ち始める（ミリ秒）
    var FALL_END = 8400;   // 落ち切って、消える（ミリ秒）

    var AudioCtx = window.AudioContext || window.webkitAudioContext;
    var ctx = null;
    var enabled = false;

    function getCtx() {
        if (!AudioCtx) return null;
        if (!ctx) {
            ctx = new AudioCtx();
        }
        if (ctx.state === 'suspended') {
            ctx.resume();
        }
        return ctx;
    }

    // 短い音量の山（エンベロープ）を付ける
    function envelope(gain, c, start, peak, length) {
        gain.gain.setValueAtTime(0.0001, start);
        gain.gain.exponentialRampToValueAtTime(peak, start + length * 0.15);
        gain.gain.exponentialRampToValueAtTime(0.0001, start + length);
    }

    function noise(c, seconds) {
        var length = Math.max(1, Math.floor(c.sampleRate * seconds));
        var buffer = c.createBuffer(1, length, c.sampleRate);
        var data = buffer.getChannelData(0);
        for (var i = 0; i < length; i++) {
            data[i] = Math.random() * 2 - 1;
        }
        var source = c.createBufferSource();
        source.buffer = buffer;
        return source;
    }

    // ギギギ…：重く低い、木造の扉がきしんで開く音（傾いている間ずっと）
    function creak(c, seconds) {
        var t = c.currentTime;
        var out = c.createGain();
        out.gain.value = 0.7;
        out.connect(c.destination);

        var source = noise(c, 2);
        source.loop = true;
        var band = c.createBiquadFilter();
        band.type = 'bandpass';
        band.Q.value = 5;
        band.frequency.value = 150;
        var tone = c.createBiquadFilter();
        tone.type = 'lowpass';
        tone.frequency.value = 520;

        var wood = c.createBiquadFilter();
        wood.type = 'bandpass';
        wood.frequency.value = 95;
        wood.Q.value = 2;
        var woodGain = c.createGain();
        woodGain.gain.value = 0.8;

        var sub = c.createOscillator();
        sub.type = 'sine';
        sub.frequency.setValueAtTime(55, t);
        var subGain = c.createGain();
        subGain.gain.value = 0.35;

        var body = c.createGain();
        body.gain.setValueAtTime(0.0001, t);

        source.connect(band);
        band.connect(tone);
        tone.connect(body);
        source.connect(wood);
        wood.connect(woodGain);
        woodGain.connect(body);
        sub.connect(subGain);
        subGain.connect(out);
        body.connect(out);

        var x = t;
        var end = t + seconds;
        while (x < end) {
            var len = Math.min(0.28 + Math.random() * 0.22, end - x);
            var f0 = 105 + Math.random() * 50;
            var f1 = f0 + 50 + Math.random() * 70;
            var peak = 0.8 + Math.random() * 0.6;

            band.frequency.setValueAtTime(f0, x);
            band.frequency.exponentialRampToValueAtTime(f1, x + len * 0.6);
            band.frequency.exponentialRampToValueAtTime(f0 * 1.05, x + len);

            sub.frequency.setValueAtTime(50 + Math.random() * 12, x);

            body.gain.setValueAtTime(0.02, x);
            body.gain.linearRampToValueAtTime(peak, x + len * 0.25);
            body.gain.linearRampToValueAtTime(peak * 0.6, x + len * 0.7);
            body.gain.linearRampToValueAtTime(0.02, x + len);

            x += len + 0.02 + Math.random() * 0.05;
        }
        body.gain.setValueAtTime(0.0001, end);

        // 高い木製のこすれる音（「ギギギギギ」）
        var hi = c.createBiquadFilter();
        hi.type = 'bandpass';
        hi.Q.value = 9;
        hi.frequency.value = 2000;
        var hiBody = c.createGain();
        hiBody.gain.setValueAtTime(0.0001, t);
        source.connect(hi);
        hi.connect(hiBody);
        hiBody.connect(out);

        var y = t;
        while (y < end) {
            var stroke = Math.min(0.09 + Math.random() * 0.06, end - y);
            var peakHi = 0.25 + Math.random() * 0.35;
            hi.frequency.setValueAtTime(1700 + Math.random() * 900, y);
            hiBody.gain.setValueAtTime(0.01, y);
            hiBody.gain.linearRampToValueAtTime(peakHi, y + stroke * 0.3);
            hiBody.gain.linearRampToValueAtTime(0.01, y + stroke);
            y += stroke + 0.01 + Math.random() * 0.02;
        }
        hiBody.gain.setValueAtTime(0.0001, end);

        source.start(t);
        source.stop(end);
        sub.start(t);
        sub.stop(end);
    }

    // バリバリ…：紙が崩れる音
    function crumble(c) {
        var t = c.currentTime;
        var out = c.createGain();
        out.gain.value = 0.6;
        out.connect(c.destination);
        for (var k = 0; k < 9; k++) {
            var at = t + Math.random() * 0.8;
            var source = noise(c, 0.06);
            var high = c.createBiquadFilter();
            high.type = 'highpass';
            high.frequency.value = 1200 + Math.random() * 2000;
            var g = c.createGain();
            envelope(g, c, at, 0.5, 0.06);
            source.connect(high);
            high.connect(g);
            g.connect(out);
            source.start(at);
            source.stop(at + 0.07);
        }
    }

    // ヒュン：落下の風切り音
    function whoosh(c) {
        var t = c.currentTime;
        var source = noise(c, 0.4);
        var band = c.createBiquadFilter();
        band.type = 'bandpass';
        band.Q.value = 2;
        band.frequency.setValueAtTime(3500, t);
        band.frequency.exponentialRampToValueAtTime(500, t + 0.35);
        var g = c.createGain();
        envelope(g, c, t, 0.45, 0.35);
        source.connect(band);
        band.connect(g);
        g.connect(c.destination);
        source.start(t);
        source.stop(t + 0.4);
    }

    // ガタッ：大きく鈍い衝撃音
    function thud(c) {
        var t = c.currentTime;
        var out = c.createGain();
        out.gain.value = 1.0;
        out.connect(c.destination);

        var osc = c.createOscillator();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(90, t);
        osc.frequency.exponentialRampToValueAtTime(35, t + 0.45);
        var g = c.createGain();
        envelope(g, c, t, 0.9, 0.5);
        osc.connect(g);
        g.connect(out);
        osc.start(t);
        osc.stop(t + 0.55);

        var source = noise(c, 0.3);
        var low = c.createBiquadFilter();
        low.type = 'lowpass';
        low.frequency.value = 320;
        var ng = c.createGain();
        envelope(ng, c, t, 0.7, 0.3);
        source.connect(low);
        low.connect(ng);
        ng.connect(out);
        source.start(t);
        source.stop(t + 0.32);
    }

    // カード1枚ぶんの効果音を、残りの時間に合わせて鳴らす
    function scheduleCard(elapsedMs) {
        var c = getCtx();
        if (!c) return;

        if (elapsedMs < FALL_START) {
            creak(c, (FALL_START - elapsedMs) / 1000);
            setTimeout(function () { thud(c); crumble(c); whoosh(c); }, FALL_START - elapsedMs);
        }
    }

    function init() {
        var button = document.getElementById('decay-sound-toggle');
        var cards = document.querySelectorAll('.diary-entry.decay-4');

        // 落ちきったカードを、ページから取り除く（倒れて消える）
        cards.forEach(function (card) {
            card.addEventListener('animationend', function (event) {
                if (event.animationName === 'decay-sag') {
                    card.remove();
                }
            });
        });

        if (!button) return;

        button.addEventListener('click', function () {
            enabled = !enabled;
            button.setAttribute('aria-pressed', String(enabled));
            button.textContent = enabled ? '効果音：オン' : '効果音：オフ';

            if (enabled) {
                cards.forEach(function (card) {
                    if (!card.isConnected || !card.getAnimations) return;
                    var animations = card.getAnimations();
                    if (animations.length === 0) return;
                    var elapsed = animations[0].currentTime || 0;
                    scheduleCard(elapsed);
                });
            }
        });
    }

    window.ArgDecaySound = { init: init };
})();
