// Camera and microphone preflight for the Team Quiz. No data is uploaded or recorded.
const role = new URLSearchParams(location.search).get('role');
const validRoles = ['admin', 'team1', 'team2'];
if (validRoles.includes(role)) {
  const target = role === 'admin' ? document.getElementById('admin') : document.getElementById('team');
  if (target) {
    const panel = document.createElement('section');
    panel.id = 'cameraPreviewPanel';
    panel.innerHTML = `
      <h2>Video &amp; Audio Test</h2>
      <p>This first test checks your camera and microphone. It does not send video or sound to anyone else.</p>
      <video id="localCameraPreview" autoplay muted playsinline style="display:block;width:100%;max-width:420px;background:#182438;border-radius:10px;aspect-ratio:16/9;object-fit:cover"></video>
      <p id="cameraTestStatus" aria-live="polite">Camera is off.</p>
      <button type="button" id="startCameraTest">Start Camera &amp; Microphone</button>
      <button type="button" id="muteCameraTest" disabled>Mute Microphone</button>
      <button type="button" id="stopCameraTest" disabled>Stop Camera &amp; Microphone</button>`;
    target.appendChild(panel);
    const $ = id => panel.querySelector('#' + id);
    let stream = null;
    const status = text => $('cameraTestStatus').textContent = text;
    $('startCameraTest').addEventListener('click', async () => {
      try {
        if (!navigator.mediaDevices?.getUserMedia) throw new Error('This browser does not support camera access.');
        stream = await navigator.mediaDevices.getUserMedia({
          video: { facingMode: 'user' },
          audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true }
        });
        $('localCameraPreview').srcObject = stream;
        $('startCameraTest').disabled = true;
        $('stopCameraTest').disabled = false;
        $('muteCameraTest').disabled = false;
        $('muteCameraTest').textContent = 'Mute Microphone';
        status('Camera and microphone ready. Your preview is visible only on this device.');
      } catch (err) { status('Could not start camera/microphone: ' + err.message); }
    });
    $('muteCameraTest').addEventListener('click', () => {
      if (!stream) return;
      const tracks = stream.getAudioTracks();
      const newEnabled = !tracks.some(t => t.enabled);
      tracks.forEach(t => t.enabled = newEnabled);
      $('muteCameraTest').textContent = newEnabled ? 'Mute Microphone' : 'Unmute Microphone';
      status(newEnabled ? 'Microphone enabled.' : 'Microphone muted.');
    });
    const stop = () => {
      if (stream) stream.getTracks().forEach(t => t.stop());
      stream = null;
      $('localCameraPreview').srcObject = null;
      $('startCameraTest').disabled = false;
      $('stopCameraTest').disabled = true;
      $('muteCameraTest').disabled = true;
      status('Camera and microphone stopped.');
    };
    $('stopCameraTest').addEventListener('click', stop);
    window.addEventListener('pagehide', stop);
  }
}
