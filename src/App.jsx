import { useEffect, useRef, useState } from "react";

const MORSE = {
  "-----":"0", ".----":"1", "..---":"2", "...--":"3", "....-":"4",
  ".....":"5", "-....":"6", "--...":"7", "---..":"8", "----.":"9"
};

export default function App() {
  const [digits, setDigits] = useState("");
  const [marks, setMarks] = useState([]);
  const [dotMs, setDotMs] = useState(120);
  const [status, setStatus] = useState("Chưa bật micro");
  const [signal, setSignal] = useState("Đang chờ tín hiệu Morse…");
  const [level, setLevel] = useState("Âm thanh: —");
  const [error, setError] = useState("");
  const [listening, setListening] = useState(false);
  const audioRef = useRef(null);
  const rafRef = useRef(0);
  const state = useRef({active:false, inTone:false, toneStart:0, silenceStart:0, noiseFloor:0.003, marks:[]});
  const dotRef = useRef(dotMs);
  useEffect(() => { dotRef.current = dotMs; }, [dotMs]);

  function stop() {
    state.current.active = false;
    cancelAnimationFrame(rafRef.current);
    if (audioRef.current) {
      audioRef.current.stream.getTracks().forEach(t => t.stop());
      audioRef.current.ctx.close();
      audioRef.current = null;
    }
    state.current.inTone = false;
    state.current.marks = [];
    setMarks([]);
    setListening(false);
    setStatus("Đã dừng micro");
    setLevel("Âm thanh: —");
  }

  function addMark(duration) {
    const mark = duration > Number(dotRef.current) * 2 ? "-" : ".";
    const next = [...state.current.marks, mark].slice(-5);
    state.current.marks = next;
    setMarks(next);
    if (next.length === 5) {
      const digit = MORSE[next.join("")];
      if (digit !== undefined) {
        setDigits(old => old + digit);
        setSignal(`Đã nhận số ${digit}`);
      } else setSignal("Mã không hợp lệ – đã bỏ qua");
      state.current.marks = [];
      setMarks([]);
    }
  }

  async function start() {
    setError("");
    if (!navigator.mediaDevices?.getUserMedia) {
      setError("Cần mở website bằng HTTPS trên Safari và cấp quyền micro.");
      return;
    }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        audio: { echoCancellation:false, noiseSuppression:false, autoGainControl:false }
      });
      const Ctx = window.AudioContext || window.webkitAudioContext;
      const ctx = new Ctx();
      await ctx.resume();
      const analyser = ctx.createAnalyser();
      analyser.fftSize = 2048;
      analyser.smoothingTimeConstant = 0;
      ctx.createMediaStreamSource(stream).connect(analyser);
      audioRef.current = {stream, ctx};
      state.current = {...state.current, active:true, inTone:false, silenceStart:0, noiseFloor:0.003, marks:[]};
      setMarks([]);
      setListening(true);
      setStatus("Đang nghe âm thanh từ máy thu LSB");
      setSignal("Đang chờ tiếng bíp Morse…");
      const data = new Uint8Array(analyser.fftSize);
      const loop = () => {
        if (!state.current.active) return;
        analyser.getByteTimeDomainData(data);
        let sum = 0;
        for (let i=0;i<data.length;i++) { const v=(data[i]-128)/128; sum += v*v; }
        const rms = Math.sqrt(sum/data.length);
        setLevel(`Mức âm thanh: ${(rms*100).toFixed(1)}%`);
        const threshold = Math.max(0.012, state.current.noiseFloor*3.2);
        const now = performance.now();
        const tone = rms > threshold;
        if (!tone) state.current.noiseFloor = state.current.noiseFloor*0.98 + rms*0.02;

        if (tone && !state.current.inTone) {
          state.current.inTone = true;
          state.current.toneStart = now;
          if (state.current.silenceStart && now-state.current.silenceStart > Number(dotRef.current)*4 && state.current.marks.length) {
            state.current.marks=[]; setMarks([]);
          }
          state.current.silenceStart = 0;
          setSignal("Đang nhận tín hiệu…");
        } else if (!tone && state.current.inTone) {
          state.current.inTone = false;
          const duration = now-state.current.toneStart;
          if (duration >= Math.max(35, Number(dotRef.current)*0.35)) addMark(duration);
          state.current.silenceStart = now;
        } else if (!tone && !state.current.inTone && state.current.marks.length && state.current.silenceStart && now-state.current.silenceStart > Number(dotRef.current)*8) {
          state.current.marks=[]; setMarks([]); state.current.silenceStart=0;
        }
        rafRef.current = requestAnimationFrame(loop);
      };
      rafRef.current = requestAnimationFrame(loop);
    } catch (e) {
      setError(`Không truy cập được micro. Hãy kiểm tra quyền Microphone và kết nối âm thanh.\n${e.message}`);
      setStatus("Không truy cập được micro");
    }
  }

  useEffect(() => () => {
    state.current.active = false;
    cancelAnimationFrame(rafRef.current);
    if (audioRef.current) {
      audioRef.current.stream.getTracks().forEach(t => t.stop());
      audioRef.current.ctx.close();
    }
  }, []);

  async function copy() {
    if (!digits) { setSignal("Chưa có số để sao chép"); return; }
    try { await navigator.clipboard.writeText(digits); setSignal("Đã sao chép dãy số"); }
    catch { setSignal("Không sao chép được; hãy chọn và sao chép thủ công"); }
  }

  return <main className="app">
    <header><h1>MORSE NUMBER</h1><p>Giải mã Morse thành dãy số từ âm thanh máy thu</p></header>
    <section className="card config">
      <div className="configTitle">CẤU HÌNH THU ĐÃ CHỌN</div>
      <div className="freq">4.20069 <small>MHz</small></div>
      <div className="chips"><span>Chế độ: LSB</span><span>Giải mã: Morse số 0–9</span></div>
      <p className="hint">Tần số và chế độ là thông tin cấu hình hiển thị. Ứng dụng không tự điều khiển hay dò tần số máy thu.</p>
    </section>
    <section className="card">
      <div className="status"><i className={listening?"dot on":"dot"} />{status}</div>
      <div className="result" aria-live="polite">{digits || "—"}</div>
      <div className="sub">Dãy số đã nhận được</div>
      <div className="actions"><button className="secondary" onClick={copy}>Sao chép</button><button className="danger" onClick={()=>{setDigits("");setMarks([]);state.current.marks=[];setSignal("Đã xóa kết quả");}}>Xóa kết quả</button></div>
    </section>
    <section className="card">
      <div className="status">Mã đang nhận</div><div className="pattern">{marks.length?marks.join(" "):"·····"}</div>
      <div className="reading"><span>{signal}</span><span>{level}</span></div>
    </section>
    <button className="primary" onClick={listening?stop:start}>{listening?"■ Dừng nghe":"🎙 Bắt đầu nghe qua micro"}</button>
    {error && <div className="error">{error}</div>}
    <section className="card">
      <strong>Cài đặt nhận diện</strong>
      <label htmlFor="dot">Thời gian một DIT <b>{dotMs} ms</b></label>
      <input id="dot" type="range" min="60" max="250" step="10" value={dotMs} onChange={e=>setDotMs(Number(e.target.value))}/>
      <p className="hint">Điều chỉnh theo tốc độ phát Morse. Mỗi chữ số gồm đúng 5 tín hiệu.</p>
    </section>
    <section className="card note"><strong>Kết nối máy thu</strong>
      <ol><li>Chỉnh máy thu của bạn đến 4.20069 MHz, chế độ LSB, theo hướng dẫn thiết bị.</li><li>Đưa âm thanh đầu ra đã giải điều chế từ máy thu vào đầu vào âm thanh của iPhone, hoặc đặt iPhone gần loa máy thu.</li><li>Mở trang HTTPS bằng Safari, cấp quyền micro rồi nhấn Bắt đầu nghe.</li><li>Kiểm tra thanh mức âm thanh và điều chỉnh âm lượng máy thu để tiếng bíp rõ, không rè.</li></ol>
      <p>iPhone không tự thu sóng RF 4.20069 MHz. Muốn nối trực tiếp cần giao diện âm thanh/adapter USB-C có đầu vào microphone hoặc line-in tương thích; Bluetooth có thể làm méo thời gian tín hiệu.</p>
    </section>
    <footer>Chỉ xử lý âm thanh đầu vào · Không tự điều khiển bộ thu RF</footer>
  </main>;
}
