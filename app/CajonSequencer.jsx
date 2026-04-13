"use client";
import React, { useState, useEffect, useRef, useCallback } from "react";
import {
  Play,
  Square,
  Trash2,
  Volume2,
  Music,
  RefreshCcw,
  Upload,
  CheckCircle2,
  Copy,
  Check,
  FileText,
} from "lucide-react";

// Cấu hình các nhạc cụ (Không dùng URL tĩnh nữa để tương thích môi trường sandbox)
const INSTRUMENTS = [
  { id: "kick", name: "Kick (Bass)", color: "bg-blue-500" },
  { id: "snare-on", name: "Snare (Mạnh)", color: "bg-red-500" },
  { id: "snare-off", name: "Snare (Nhẹ/Ghost)", color: "bg-amber-400" },
];

// Các mẫu nhịp (Presets) được tạo sẵn
const PRESETS = {
  empty: {
    name: "Trống (Clear)",
    timeSig: 4,
    pattern: {
      kick: [
        false,
        false,
        false,
        false,
        false,
        false,
        false,
        false,
        false,
        false,
        false,
        false,
        false,
        false,
        false,
        false,
      ],
      "snare-on": [
        false,
        false,
        false,
        false,
        false,
        false,
        false,
        false,
        false,
        false,
        false,
        false,
        false,
        false,
        false,
        false,
      ],
      "snare-off": [
        false,
        false,
        false,
        false,
        false,
        false,
        false,
        false,
        false,
        false,
        false,
        false,
        false,
        false,
        false,
        false,
      ],
    },
  },
  "pop-rock": {
    name: "Điệu Pop/Rock (4/4)",
    timeSig: 4,
    pattern: {
      kick: [
        true,
        false,
        false,
        false,
        false,
        false,
        false,
        false,
        true,
        false,
        false,
        false,
        false,
        false,
        false,
        false,
      ],
      "snare-on": [
        false,
        false,
        false,
        false,
        true,
        false,
        false,
        false,
        false,
        false,
        false,
        false,
        true,
        false,
        false,
        false,
      ],
      "snare-off": [
        false,
        false,
        true,
        false,
        false,
        false,
        true,
        false,
        false,
        false,
        true,
        false,
        false,
        false,
        true,
        false,
      ],
    },
  },
  bossa: {
    name: "Điệu Bossa Nova (4/4)",
    timeSig: 4,
    pattern: {
      kick: [
        true,
        false,
        false,
        true,
        false,
        false,
        true,
        false,
        true,
        false,
        false,
        true,
        false,
        false,
        true,
        false,
      ],
      "snare-on": [
        false,
        false,
        false,
        false,
        true,
        false,
        false,
        false,
        false,
        false,
        true,
        false,
        false,
        false,
        false,
        false,
      ],
      "snare-off": [
        false,
        true,
        false,
        false,
        false,
        true,
        false,
        true,
        false,
        true,
        false,
        false,
        false,
        true,
        false,
        true,
      ],
    },
  },
  waltz: {
    name: "Điệu Waltz (3/4)",
    timeSig: 3,
    pattern: {
      kick: [
        true,
        false,
        false,
        false,
        false,
        false,
        false,
        false,
        false,
        false,
        false,
        false,
      ],
      "snare-on": [
        false,
        false,
        false,
        false,
        true,
        false,
        false,
        false,
        true,
        false,
        false,
        false,
      ],
      "snare-off": [
        false,
        false,
        true,
        false,
        false,
        false,
        true,
        false,
        false,
        false,
        true,
        false,
      ],
    },
  },
};

export default function CajonSequencer() {
  // Trạng thái của file âm thanh do người dùng cung cấp
  const [audioFiles, setAudioFiles] = useState({
    kick: "/kick-on.mp3",
    "snare-on": "/snare-on.mp3",
    "snare-off": "/snare-off.mp3",
  });
  const [isSetupDone, setIsSetupDone] = useState(false);
  const [isProcessingFiles, setIsProcessingFiles] = useState(false);

  // Trạng thái của Sequencer
  const [isPlaying, setIsPlaying] = useState(false);
  const [bpm, setBpm] = useState(100);
  const [timeSig, setTimeSig] = useState(4);
  const [pattern, setPattern] = useState(PRESETS["pop-rock"].pattern);
  const [activeStep, setActiveStep] = useState(-1);
  const [loadingError, setLoadingError] = useState("");

  // Trạng thái cho phần Ký hiệu (Text Pattern)
  const [textPattern, setTextPattern] = useState("");
  const [isCopied, setIsCopied] = useState(false);
  const [textError, setTextError] = useState("");

  const stepCount = timeSig * 4;

  const audioEngine = useRef({
    ctx: null,
    buffers: {},
    nextNoteTime: 0,
    currentStep: 0,
    timerID: null,
  });

  const bpmRef = useRef(bpm);
  const patternRef = useRef(pattern);
  const stepCountRef = useRef(stepCount);

  useEffect(() => {
    bpmRef.current = bpm;
  }, [bpm]);
  useEffect(() => {
    patternRef.current = pattern;
  }, [pattern]);
  useEffect(() => {
    stepCountRef.current = stepCount;
  }, [stepCount]);

  // Đồng bộ Pattern trên lưới sang dạng Ký hiệu Văn bản
  useEffect(() => {
    let result = [];
    for (let i = 0; i < stepCount; i++) {
      let stepStr = "";
      if (pattern["kick"]?.[i]) stepStr += "K";
      if (pattern["snare-on"]?.[i]) stepStr += "S";
      if (pattern["snare-off"]?.[i]) stepStr += "s";
      if (!stepStr) stepStr = "-";

      result.push(stepStr);
      // Thêm vạch nhịp | sau mỗi 4 nốt
      if ((i + 1) % 4 === 0 && i !== stepCount - 1) {
        result.push("|");
      }
    }
    setTextPattern(result.join(" "));
  }, [pattern, stepCount]);

  // Đọc Ký hiệu Văn bản và Áp dụng vào lưới
  const applyTextPattern = () => {
    try {
      // Bỏ qua dấu | và chia tách bằng khoảng trắng
      const tokens = textPattern
        .replace(/\|/g, " ")
        .split(/\s+/)
        .filter((t) => t.length > 0);

      const newPattern = {
        kick: Array(stepCount).fill(false),
        "snare-on": Array(stepCount).fill(false),
        "snare-off": Array(stepCount).fill(false),
      };

      for (let i = 0; i < Math.min(tokens.length, stepCount); i++) {
        const token = tokens[i];
        if (token.includes("K")) newPattern["kick"][i] = true;
        if (token.includes("S")) newPattern["snare-on"][i] = true;
        if (token.includes("s")) newPattern["snare-off"][i] = true;
      }

      setPattern(newPattern);
      setTextError("");
    } catch (err) {
      setTextError("Lỗi định dạng ký hiệu! Hãy kiểm tra lại.");
    }
  };

  // Sao chép chuỗi ký hiệu vào Clipboard
  const copyToClipboard = () => {
    const el = document.createElement("textarea");
    el.value = textPattern;
    document.body.appendChild(el);
    el.select();
    document.execCommand("copy");
    document.body.removeChild(el);

    setIsCopied(true);
    setTimeout(() => setIsCopied(false), 2000);
  };

  // Clean up khi component unmount
  useEffect(() => {
    return () => {
      if (audioEngine.current.ctx) {
        audioEngine.current.ctx.close();
      }
    };
  }, []);

  // Xử lý nạp file âm thanh trực tiếp (Bypass lỗi fetch CORS/Blob)
  const initAudio = async () => {
    setIsProcessingFiles(true);
    setLoadingError("");

    try {
      const AudioContext = window.AudioContext || window.webkitAudioContext;
      const ctx = new AudioContext();
      audioEngine.current.ctx = ctx;

      const loadSound = async (id, fileOrUrl) => {
        let arrayBuffer;
        if (typeof fileOrUrl === "string") {
          const response = await fetch(fileOrUrl);
          arrayBuffer = await response.arrayBuffer();
        } else {
          arrayBuffer = await fileOrUrl.arrayBuffer();
        }
        const audioBuffer = await ctx.decodeAudioData(arrayBuffer);
        audioEngine.current.buffers[id] = audioBuffer;
      };

      await Promise.all(
        INSTRUMENTS.map((inst) => loadSound(inst.id, audioFiles[inst.id])),
      );

      setIsSetupDone(true);
    } catch (e) {
      console.error("Lỗi khi xử lý file:", e);
      setLoadingError(
        "Có lỗi xảy ra khi xử lý file âm thanh. Đảm bảo bạn đã chọn đúng file .mp3 hợp lệ.",
      );
    } finally {
      setIsProcessingFiles(false);
    }
  };

  const playNote = useCallback((buffer, time) => {
    const ctx = audioEngine.current.ctx;
    if (!ctx || !buffer) return;

    const source = ctx.createBufferSource();
    source.buffer = buffer;
    source.connect(ctx.destination);
    source.start(time);
  }, []);

  const scheduler = useCallback(() => {
    const engine = audioEngine.current;
    if (!engine.ctx) return;

    while (engine.nextNoteTime < engine.ctx.currentTime + 0.1) {
      const step = engine.currentStep;
      const time = engine.nextNoteTime;
      const currentPattern = patternRef.current;

      INSTRUMENTS.forEach((inst) => {
        if (currentPattern[inst.id] && currentPattern[inst.id][step]) {
          playNote(engine.buffers[inst.id], time);
        }
      });

      const delay = Math.max(0, (time - engine.ctx.currentTime) * 1000);
      setTimeout(() => {
        setActiveStep(step);
      }, delay);

      const secondsPerBeat = 60.0 / bpmRef.current;
      engine.nextNoteTime += 0.25 * secondsPerBeat;
      engine.currentStep = (engine.currentStep + 1) % stepCountRef.current;
    }

    engine.timerID = setTimeout(scheduler, 25);
  }, [playNote]);

  const togglePlay = () => {
    const engine = audioEngine.current;
    if (isPlaying) {
      clearTimeout(engine.timerID);
      setIsPlaying(false);
      setActiveStep(-1);
    } else {
      if (engine.ctx.state === "suspended") {
        engine.ctx.resume();
      }
      engine.currentStep = 0;
      engine.nextNoteTime = engine.ctx.currentTime + 0.05;
      setIsPlaying(true);
      scheduler();
    }
  };

  const toggleStep = (instrumentId, stepIndex) => {
    setPattern((prev) => ({
      ...prev,
      [instrumentId]: prev[instrumentId].map((val, idx) =>
        idx === stepIndex ? !val : val,
      ),
    }));
  };

  const handleTimeSigChange = (newSig) => {
    if (isPlaying) togglePlay();
    setTimeSig(newSig);
    const newStepCount = newSig * 4;

    setPattern((prev) => {
      const next = { ...prev };
      Object.keys(next).forEach((key) => {
        let arr = [...next[key]];
        if (arr.length < newStepCount) {
          while (arr.length < newStepCount) arr.push(false);
        } else {
          arr = arr.slice(0, newStepCount);
        }
        next[key] = arr;
      });
      return next;
    });
  };

  const loadPreset = (presetKey) => {
    const preset = PRESETS[presetKey];
    if (isPlaying) togglePlay();
    setTimeSig(preset.timeSig);

    setPattern({
      kick: [...preset.pattern["kick"]],
      "snare-on": [...preset.pattern["snare-on"]],
      "snare-off": [...preset.pattern["snare-off"]],
    });
  };

  // MÀN HÌNH SETUP
  if (!isSetupDone) {
    const allSelected =
      audioFiles.kick && audioFiles["snare-on"] && audioFiles["snare-off"];

    return (
      <div className="min-h-screen bg-slate-100 p-4 flex items-center justify-center font-sans text-slate-800">
        <div className="bg-white p-8 rounded-2xl shadow-xl max-w-md w-full border border-slate-200">
          <div className="flex items-center justify-center mb-4">
            <div className="w-16 h-16 bg-blue-100 rounded-full flex items-center justify-center">
              <Upload className="w-8 h-8 text-blue-600" />
            </div>
          </div>

          <h1 className="text-2xl font-bold text-center mb-2">
            Nạp âm thanh Cajon
          </h1>
          <p className="text-slate-600 text-center mb-8 text-sm">
            Ứng dụng đã sẵn sàng với âm thanh mặc định. Bạn có thể nhấn nút bên dưới để bắt đầu ngay, hoặc tải lên các file âm thanh tuỳ chỉnh của riêng bạn.
          </p>

          <div className="space-y-4 mb-8">
            {INSTRUMENTS.map((inst) => (
              <div
                key={inst.id}
                className="flex flex-col p-4 bg-slate-50 border border-slate-200 rounded-xl"
              >
                <div className="flex justify-between items-center mb-2">
                  <label className="text-sm font-bold text-slate-700">
                    {inst.name}
                  </label>
                  {audioFiles[inst.id] && (
                    <CheckCircle2 className="w-5 h-5 text-emerald-500" />
                  )}
                </div>
                <input
                  type="file"
                  accept="audio/mp3, audio/mpeg, audio/wav"
                  onChange={(e) =>
                    setAudioFiles((prev) => ({
                      ...prev,
                      [inst.id]: e.target.files[0],
                    }))
                  }
                  className="block w-full text-sm text-slate-500
                    file:mr-4 file:py-2 file:px-4
                    file:rounded-full file:border-0
                    file:text-sm file:font-semibold
                    file:bg-blue-100 file:text-blue-700
                    hover:file:bg-blue-200 cursor-pointer transition-colors"
                />
              </div>
            ))}
          </div>

          <button
            onClick={initAudio}
            disabled={!allSelected || isProcessingFiles}
            className="w-full py-3.5 bg-blue-600 text-white rounded-xl font-bold disabled:bg-slate-300 disabled:cursor-not-allowed hover:bg-blue-700 transition-all flex justify-center items-center"
          >
            {isProcessingFiles ? (
              <>
                <RefreshCcw className="w-5 h-5 mr-2 animate-spin" /> Đang xử
                lý...
              </>
            ) : (
              "Mở Sequencer"
            )}
          </button>

          {loadingError && (
            <div className="mt-4 p-3 bg-red-50 text-red-600 text-sm rounded-lg border border-red-100">
              {loadingError}
            </div>
          )}
        </div>
      </div>
    );
  }

  // MÀN HÌNH SEQUENCER CHÍNH
  return (
    <div className="min-h-screen bg-slate-100 p-4 md:p-8 font-sans text-slate-800">
      <div className="max-w-4xl mx-auto bg-white rounded-2xl shadow-xl overflow-hidden border border-slate-200">
        {/* Header */}
        <div className="bg-slate-800 text-white p-6 flex flex-col md:flex-row items-center justify-between">
          <div className="flex items-center space-x-3 mb-4 md:mb-0">
            <Music className="w-8 h-8 text-blue-400" />
            <div>
              <h1 className="text-2xl font-bold">Cajon Sequencer</h1>
              <p className="text-slate-300 text-sm">
                Chạy bằng file âm thanh của bạn
              </p>
            </div>
          </div>

          <div className="flex items-center">
            <span className="flex items-center text-emerald-400 text-sm font-medium bg-emerald-400/10 px-3 py-1.5 rounded-full">
              <Volume2 className="w-4 h-4 mr-1.5" /> Âm thanh đã nạp
            </span>
          </div>
        </div>

        {/* Thanh Điều khiển (Controls) */}
        <div className="p-6 border-b border-slate-200 bg-slate-50 flex flex-wrap gap-6 items-end">
          <button
            onClick={togglePlay}
            className={`flex items-center justify-center space-x-2 px-8 py-3 rounded-xl font-bold text-white transition-all transform active:scale-95 ${
              isPlaying
                ? "bg-red-500 hover:bg-red-600 shadow-red-500/30"
                : "bg-emerald-500 hover:bg-emerald-600 shadow-emerald-500/30"
            } shadow-lg`}
          >
            {isPlaying ? (
              <>
                <Square className="w-5 h-5 fill-current" /> <span>Dừng</span>
              </>
            ) : (
              <>
                <Play className="w-5 h-5 fill-current" /> <span>Phát Nhạc</span>
              </>
            )}
          </button>

          <div className="flex-1 min-w-[200px]">
            <div className="flex justify-between mb-1">
              <label className="text-sm font-semibold text-slate-600">
                Tốc độ (BPM)
              </label>
              <span className="text-sm font-bold text-slate-800">{bpm}</span>
            </div>
            <input
              type="range"
              min="60"
              max="200"
              value={bpm}
              onChange={(e) => setBpm(parseInt(e.target.value))}
              className="w-full h-2 bg-slate-300 rounded-lg appearance-none cursor-pointer accent-blue-500"
            />
          </div>

          <div className="flex flex-col">
            <label className="text-sm font-semibold text-slate-600 mb-1">
              Nhịp
            </label>
            <select
              value={timeSig}
              onChange={(e) => handleTimeSigChange(parseInt(e.target.value))}
              className="px-4 py-2 bg-white border border-slate-300 rounded-lg shadow-sm focus:outline-none focus:ring-2 focus:ring-blue-500 cursor-pointer"
            >
              <option value={2}>2/4</option>
              <option value={3}>3/4</option>
              <option value={4}>4/4</option>
            </select>
          </div>

          <div className="flex flex-col">
            <label className="text-sm font-semibold text-slate-600 mb-1">
              Cài đặt sẵn
            </label>
            <select
              onChange={(e) => {
                if (e.target.value !== "custom") loadPreset(e.target.value);
              }}
              defaultValue="pop-rock"
              className="px-4 py-2 bg-white border border-slate-300 rounded-lg shadow-sm focus:outline-none focus:ring-2 focus:ring-blue-500 cursor-pointer"
            >
              <option value="custom" disabled hidden>
                -- Chọn điệu --
              </option>
              {Object.entries(PRESETS).map(([key, preset]) => (
                <option key={key} value={key}>
                  {preset.name}
                </option>
              ))}
            </select>
          </div>

          <button
            onClick={() => loadPreset("empty")}
            className="p-2.5 text-slate-500 hover:text-red-500 hover:bg-red-50 rounded-lg transition-colors border border-transparent hover:border-red-200"
            title="Xóa trống"
          >
            <Trash2 className="w-5 h-5" />
          </button>
        </div>

        {/* Lưới Sequencer (Grid) */}
        <div className="p-6 overflow-x-auto">
          <div className="min-w-max">
            <div className="flex mb-4 ml-[120px]">
              {Array.from({ length: stepCount }).map((_, i) => {
                const isBeatStart = i % 4 === 0;
                return (
                  <div
                    key={`header-${i}`}
                    className={`w-10 flex justify-center text-xs font-bold ${isBeatStart ? "text-slate-800" : "text-slate-400"}`}
                  >
                    {isBeatStart
                      ? Math.floor(i / 4) + 1
                      : ["e", "+", "a"][(i % 4) - 1]}
                  </div>
                );
              })}
            </div>

            <div className="space-y-3">
              {INSTRUMENTS.map((inst) => (
                <div key={inst.id} className="flex items-center">
                  <div className="w-[120px] pr-4 font-semibold text-sm text-slate-700 flex items-center justify-end text-right">
                    {inst.name}
                  </div>

                  <div className="flex rounded-lg overflow-hidden border border-slate-300 shadow-sm bg-slate-200 gap-px p-px">
                    {Array.from({ length: stepCount }).map((_, i) => {
                      const isActiveStep = i === activeStep;
                      const isSelected =
                        pattern[inst.id] && pattern[inst.id][i];
                      const isBeatStart = i % 4 === 0;

                      return (
                        <button
                          key={`${inst.id}-${i}`}
                          onClick={() => toggleStep(inst.id, i)}
                          className={`
                            w-10 h-12 flex-shrink-0 transition-all duration-75 relative
                            ${isBeatStart && i !== 0 ? "ml-1" : ""} 
                            ${isSelected ? inst.color : "bg-white hover:bg-slate-100"}
                            ${isActiveStep ? "ring-inset ring-4 ring-white/50 brightness-110 scale-105 z-10 rounded-md shadow-md" : "rounded-sm"}
                          `}
                        >
                          {isSelected && (
                            <div className="absolute inset-0 flex items-center justify-center opacity-40 mix-blend-overlay">
                              <div className="w-2 h-2 rounded-full bg-white shadow-sm"></div>
                            </div>
                          )}
                        </button>
                      );
                    })}
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>

        {/* Khối nhập xuất ký hiệu (Tab) */}
        <div className="p-6 border-t border-slate-200 bg-white">
          <div className="flex items-center space-x-2 mb-3">
            <FileText className="w-5 h-5 text-slate-500" />
            <h3 className="font-bold text-slate-700">
              Ký hiệu điệu trống (Chia sẻ & Nhập)
            </h3>
          </div>

          <div className="flex flex-col md:flex-row gap-4 items-start">
            <div className="flex-1 w-full">
              <input
                type="text"
                value={textPattern}
                onChange={(e) => {
                  setTextPattern(e.target.value);
                  setTextError("");
                }}
                className={`w-full font-mono text-sm p-3 border rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500 ${textError ? "border-red-500 bg-red-50" : "border-slate-300 bg-slate-50"}`}
                placeholder="VD: K - s - | S - s - | K - s - | S - s -"
              />
              {textError && (
                <p className="text-red-500 text-xs mt-1">{textError}</p>
              )}
              <p className="text-slate-500 text-xs mt-2">
                <span className="font-bold">Quy ước:</span>{" "}
                <strong className="text-blue-600">K</strong> = Kick,{" "}
                <strong className="text-red-600">S</strong> = Snare Mạnh,{" "}
                <strong className="text-amber-500">s</strong> = Snare Nhẹ,{" "}
                <strong>-</strong> = Nghỉ, <strong>|</strong> = Vạch nhịp. Các
                bước cách nhau bằng khoảng trắng.
              </p>
            </div>

            <div className="flex gap-2 w-full md:w-auto">
              <button
                onClick={applyTextPattern}
                className="flex-1 md:flex-none px-4 py-3 bg-slate-800 text-white rounded-lg text-sm font-bold hover:bg-slate-700 transition-colors"
              >
                Áp dụng
              </button>
              <button
                onClick={copyToClipboard}
                className="flex-1 md:flex-none flex items-center justify-center space-x-1 px-4 py-3 bg-white border border-slate-300 text-slate-700 rounded-lg text-sm font-bold hover:bg-slate-50 transition-colors"
              >
                {isCopied ? (
                  <>
                    <Check className="w-4 h-4 text-emerald-500" />{" "}
                    <span className="text-emerald-600">Đã chép</span>
                  </>
                ) : (
                  <>
                    <Copy className="w-4 h-4" /> <span>Copy</span>
                  </>
                )}
              </button>
            </div>
          </div>
        </div>

        <div className="bg-blue-50 text-blue-800 p-4 text-sm flex items-start space-x-2">
          <div className="font-bold mt-0.5">💡 Mẹo:</div>
          <p>
            Nhấp vào các ô vuông để thêm hoặc xóa âm thanh. Sử dụng tai nghe
            hoặc loa ngoài để cảm nhận rõ nhất tiếng Bass (Kick) của Cajon.
          </p>
        </div>
      </div>
    </div>
  );
}
