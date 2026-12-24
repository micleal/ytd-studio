import "./global.css";
import { useCallback, useEffect, useMemo, useState } from "react";
import {
  ActivityIndicator,
  Pressable,
  ScrollView,
  StatusBar,
  Text,
  TextInput,
  View,
} from "react-native";
import { CameraView, useCameraPermissions } from "expo-camera";
import * as Crypto from "expo-crypto";
import * as SecureStore from "expo-secure-store";
import { StatusBar as ExpoStatusBar } from "expo-status-bar";
import { VideoView, useVideoPlayer } from "expo-video";
import {
  ArrowDownToLine,
  Check,
  ChevronLeft,
  CircleHelp,
  Download,
  Film,
  Link2,
  Pause,
  Play,
  QrCode,
  RefreshCw,
  Smartphone,
  X,
} from "lucide-react-native";

type Pairing = { type: "ytd-studio-pairing"; version: 1; baseUrl: string; token: string };
type DownloadRow = {
  id: string;
  title: string;
  thumbnail: string | null;
  status: "queued" | "downloading" | "post-processing" | "completed" | "error" | "cancelled";
  progress: number;
  speed: string;
  eta: string;
  error: string | null;
  mediaUrl: string | null;
};
type Tab = "downloads" | "add" | "settings";

const colors = {
  lime: "#cbf36a",
  ink: "#10120f",
  panel: "#1b1e19",
  muted: "#9a9d93",
  white: "#f2f4eb",
};
const remoteDeviceId = `android-${Math.random().toString(36).slice(2, 12)}`;
const statusLabel: Record<DownloadRow["status"], string> = {
  queued: "Queued",
  downloading: "Downloading",
  "post-processing": "Finishing",
  completed: "Ready to play",
  error: "Failed",
  cancelled: "Cancelled",
};

function parsePairing(raw: string): Pairing {
  const value = JSON.parse(raw) as Partial<Pairing>;
  if (
    value.type !== "ytd-studio-pairing" ||
    value.version !== 1 ||
    typeof value.baseUrl !== "string" ||
    typeof value.token !== "string"
  ) {
    throw new Error("This QR code is not a YTD Studio pairing code.");
  }
  const url = new URL(value.baseUrl);
  if (url.protocol !== "http:" && url.protocol !== "https:")
    throw new Error("The Studio address must use HTTP or HTTPS.");
  return { type: value.type, version: 1, baseUrl: url.origin, token: value.token };
}

function Player({
  item,
  pairing,
  onClose,
}: {
  item: DownloadRow;
  pairing: Pairing;
  onClose: () => void;
}) {
  const source = item.mediaUrl ? `${pairing.baseUrl}${item.mediaUrl}` : null;
  const player = useVideoPlayer(
    source ? { uri: source, headers: { Authorization: `Bearer ${pairing.token}` } } : null,
    (instance) => instance.play(),
  );
  const [status, setStatus] = useState("Preparing media request…");
  const [playerError, setPlayerError] = useState("");
  useEffect(() => {
    let active = true;
    if (!source) {
      setPlayerError("Studio did not provide a media URL for this download.");
      return;
    }
    setStatus("Checking the completed media on Studio…");
    void fetch(source, {
      headers: { Authorization: `Bearer ${pairing.token}`, Range: "bytes=0-0" },
      signal: AbortSignal.timeout(10000),
    })
      .then(async (response) => {
        if (!response.ok && response.status !== 206) {
          throw new Error(`Studio media request returned HTTP ${response.status}${response.status === 401 ? " (pairing token rejected)" : response.status === 404 ? " (file missing or download no longer completed)" : ""}.`);
        }
        await response.body?.cancel();
        if (active) setStatus("Connected to Studio. Loading video…");
      })
      .catch((cause: unknown) => {
        if (active) setPlayerError(`${cause instanceof Error ? cause.message : "Could not request media from Studio."} Check the Studio address, Wi-Fi, and PC firewall.`);
      });
    return () => { active = false; };
  }, [pairing.baseUrl, pairing.token, source]);
  useEffect(() => {
    const subscription = player.addListener("statusChange", ({ status: nextStatus, error }) => {
      if (nextStatus === "readyToPlay") setStatus("Video ready");
      else if (nextStatus === "loading") setStatus("Loading video stream…");
      else if (nextStatus === "error") setPlayerError(error?.message ?? "The Android video decoder could not play this media format.");
    });
    return () => subscription.remove();
  }, [player]);
  return (
    <View className="flex-1 bg-ink px-5 pt-5">
      <Pressable
        onPress={onClose}
        className="mb-8 h-11 w-11 items-center justify-center rounded-full bg-panel"
      >
        <ChevronLeft color={colors.white} />
      </Pressable>
      <Text className="mb-2 text-xs font-bold uppercase tracking-[3px] text-lime">NOW PLAYING</Text>
      <Text numberOfLines={2} className="mb-5 text-3xl font-bold text-white">{item.title}</Text>
      <View style={{ height: 280, width: "100%", backgroundColor: colors.panel, borderRadius: 16, overflow: "hidden" }}>
        <VideoView player={player} nativeControls contentFit="contain" style={{ flex: 1 }} />
        {player.status !== "readyToPlay" && !playerError ? <View pointerEvents="none" className="absolute inset-0 items-center justify-center bg-[#10120f]/70"><ActivityIndicator color={colors.lime}/><Text className="mt-3 px-5 text-center text-sm text-white">{status}</Text></View> : null}
      </View>
      {playerError ? <View className="mt-4 rounded-xl bg-[#3b2923] p-4"><Text className="mb-1 font-bold text-[#ffb59c]">Playback error</Text><Text className="text-sm leading-5 text-[#ffb59c]">{playerError}</Text><Text selectable className="mt-2 text-xs text-muted">{source ?? "No media URL"}</Text></View> : <Text className="mt-4 text-sm text-muted">{status} · Seeking streams directly from Studio.</Text>}
    </View>
  );
}

export default function App() {
  const [pairing, setPairing] = useState<Pairing | null>(null);
  const [pairingLoaded, setPairingLoaded] = useState(false);
  const [rows, setRows] = useState<DownloadRow[]>([]);
  const [tab, setTab] = useState<Tab>("downloads");
  const [url, setUrl] = useState("");
  const [busy, setBusy] = useState(false);
  const [scan, setScan] = useState(false);
  const [playing, setPlaying] = useState<DownloadRow | null>(null);
  const [permission, requestPermission] = useCameraPermissions();
  const [error, setError] = useState("");
  const [cameraError, setCameraError] = useState("");
  const [pairingBusy, setPairingBusy] = useState(false);

  useEffect(() => {
    void SecureStore.getItemAsync("ytd-studio-pairing-v1")
      .then((saved) => {
        if (saved) {
          try { setPairing(parsePairing(saved)); }
          catch { void SecureStore.deleteItemAsync("ytd-studio-pairing-v1"); }
        }
      })
      .catch(() => setError("Could not restore the saved Studio connection."))
      .finally(() => setPairingLoaded(true));
  }, []);

  const request = useCallback(
    async (path: string, init: RequestInit = {}) => {
      if (!pairing) throw new Error("Pair with YTD Studio first.");
      const response = await fetch(`${pairing.baseUrl}${path}`, {
        ...init,
        headers: {
          Authorization: `Bearer ${pairing.token}`,
          "Content-Type": "application/json",
          "X-YTD-Device-Id": remoteDeviceId,
          "X-YTD-Device-Name": "Android phone",
          ...init.headers,
        },
      });
      const body = await response.json();
      if (!response.ok) throw new Error(body.error ?? `Studio returned ${response.status}`);
      return body;
    },
    [pairing],
  );

  const refresh = useCallback(async () => {
    if (!pairing) return;
    try {
      setRows(await request("/api/downloads"));
      setError("");
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Could not reach Studio.");
    }
  }, [pairing, request]);

  useEffect(() => {
    if (!pairing) return;
    void refresh();
    const timer = setInterval(() => void refresh(), 2500);
    return () => clearInterval(timer);
  }, [pairing, refresh]);

  const pair = async (raw: string) => {
    try {
      const candidate = parsePairing(raw);
      setPairingBusy(true);
      setError("");
      const response = await fetch(`${candidate.baseUrl}/api/health`, {
        signal: AbortSignal.timeout(8000),
      });
      if (!response.ok)
        throw new Error("Studio did not respond. Check that both devices share the same Wi-Fi.");
      setPairing(candidate);
      await SecureStore.setItemAsync("ytd-studio-pairing-v1", JSON.stringify(candidate));
      setScan(false);
      setTab("downloads");
      setError("");
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Invalid pairing code.");
    } finally {
      setPairingBusy(false);
    }
  };

  const start = async () => {
    if (!url.trim()) return;
    setBusy(true);
    setError("");
    try {
      const id = await Crypto.digestStringAsync(
        Crypto.CryptoDigestAlgorithm.SHA256,
        `${url.trim()}-${Date.now()}`,
      );
      const result = await request("/api/downloads", {
        method: "POST",
        body: JSON.stringify({
          id,
          url: url.trim(),
          options: {
            mode: "video",
            videoQuality: "best",
            videoFormat: "mp4",
            audioFormat: "mp3",
            audioQuality: "192K",
            outputDir: "",
            embedSubtitles: false,
            embedThumbnail: false,
            embedMetadata: true,
            sponsorBlock: false,
            downloadPlaylist: false,
          },
        }),
      });
      if (!result.started) throw new Error("Studio could not start this download.");
      setUrl("");
      setTab("downloads");
      await refresh();
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Could not start download.");
    } finally {
      setBusy(false);
    }
  };

  const cancel = async (item: DownloadRow) => {
    try {
      await request(`/api/downloads/${encodeURIComponent(item.id)}/cancel`, { method: "POST" });
      await refresh();
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Could not cancel download.");
    }
  };

  const active = useMemo(
    () =>
      rows.filter((item) => ["queued", "downloading", "post-processing"].includes(item.status))
        .length,
    [rows],
  );

  if (!pairingLoaded) return <View className="flex-1 items-center justify-center bg-ink"><ExpoStatusBar style="light"/><ActivityIndicator color={colors.lime}/><Text className="mt-3 text-sm text-muted">Restoring Studio connection…</Text></View>;

  if (playing && pairing)
    return (
      <View className="flex-1 bg-ink">
        <ExpoStatusBar style="light" />
        <Player item={playing} pairing={pairing} onClose={() => setPlaying(null)} />
      </View>
    );
  if (scan)
    return (
      <View className="flex-1 bg-ink">
        <ExpoStatusBar style="light" />
        <View className="flex-row items-center px-5 pt-5">
          <Pressable onPress={() => setScan(false)}>
            <ChevronLeft color={colors.white} />
          </Pressable>
          <Text className="ml-3 text-xl font-bold text-white">Scan pairing code</Text>
        </View>
        {permission?.granted ? (
          <CameraView
            key="pairing-camera"
            active
            facing="back"
            className="m-5 flex-1 overflow-hidden rounded-3xl"
            barcodeScannerSettings={{ barcodeTypes: ["qr"] }}
            onMountError={({ message }) => setCameraError(message)}
            onCameraReady={() => setCameraError("")}
            onBarcodeScanned={({ data }) => {
              setScan(false);
              void pair(data);
            }}
          />
        ) : (
          <View className="flex-1 items-center justify-center px-8">
            <QrCode color={colors.lime} size={48} />
            <Text className="my-5 text-center text-white">
              {permission?.canAskAgain === false
                ? "Camera permission is blocked. Enable it in Android Settings → Apps → YTD Studio Remote → Permissions."
                : "Camera access is needed to scan Studio’s QR code."}
            </Text>
            <Pressable
              onPress={() => void requestPermission()}
              className="rounded-full bg-lime px-6 py-4"
            >
              <Text className="font-bold text-ink">
                {permission?.canAskAgain === false ? "Open Android Settings" : "Allow camera"}
              </Text>
            </Pressable>
          </View>
        )}
        {cameraError ? (
          <Text className="px-5 pb-5 text-center text-[#ff9e80]">Camera error: {cameraError}</Text>
        ) : null}
      </View>
    );

  return (
    <View className="flex-1 bg-ink">
      <ExpoStatusBar style="light" />
      <StatusBar barStyle="light-content" />
      <ScrollView
        className="flex-1"
        contentContainerStyle={{ paddingHorizontal: 22, paddingTop: 18, paddingBottom: 28 }}
      >
        <View className="mb-9 flex-row items-center justify-between">
          <View className="flex-row items-center">
            <View className="mr-3 h-11 w-11 items-center justify-center rounded-2xl bg-lime">
              <ArrowDownToLine color={colors.ink} size={23} />
            </View>
            <View>
              <Text className="text-xs font-bold uppercase tracking-[3px] text-lime">
                YTD STUDIO
              </Text>
              <Text className="text-lg font-bold text-white">Remote</Text>
            </View>
          </View>
          <Pressable
            onPress={() => {
              if (pairing) void refresh();
              else setTab("settings");
            }}
            className="h-11 w-11 items-center justify-center rounded-full bg-panel"
          >
            <RefreshCw color={colors.white} size={18} />
          </Pressable>
        </View>
        {!pairing ? (
          <View className="mt-10">
            <View className="mb-5 h-16 w-16 items-center justify-center rounded-3xl bg-panel">
              <Smartphone size={30} color={colors.lime} />
            </View>
            <Text className="mb-3 text-4xl font-bold leading-[44px] text-white">
              Your downloads,{"\n"}within reach.
            </Text>
            <Text className="mb-8 text-base leading-6 text-muted">
              Connect to Studio on your computer to manage downloads and stream your videos.
            </Text>
            <Pressable
              onPress={async () => {
                setCameraError("");
                if (!permission?.granted) {
                  const result = await requestPermission();
                  if (!result.granted) {
                    setScan(true);
                    return;
                  }
                }
                setScan(true);
              }}
              className="mb-3 flex-row items-center justify-center rounded-2xl bg-lime py-4"
            >
              <QrCode size={19} color={colors.ink} />
              <Text className="ml-2 font-bold text-ink">Scan Studio QR code</Text>
            </Pressable>
            <Text className="mb-4 mt-6 text-xs font-bold uppercase tracking-[2px] text-muted">
              OR ENTER PAIRING PAYLOAD
            </Text>
            <PairInput disabled={pairingBusy} onSubmit={pair} />
            {error ? (
              <View className="mt-3 rounded-xl bg-[#3b2923] p-3">
                <Text className="text-sm text-[#ffb59c]">{error}</Text>
              </View>
            ) : null}
            <Text className="mt-5 text-xs leading-5 text-muted">
              In Studio, open Settings → Remote access and scan the pairing QR code. Keep both
              devices on the same Wi-Fi.
            </Text>
          </View>
        ) : tab === "add" ? (
          <View>
            <Text className="mb-2 text-3xl font-bold text-white">New download</Text>
            <Text className="mb-7 text-sm text-muted">Paste a video or playlist link.</Text>
            <TextInput
              value={url}
              onChangeText={setUrl}
              autoCapitalize="none"
              autoCorrect={false}
              keyboardType="url"
              placeholder="https://…"
              placeholderTextColor="#73766e"
              className="mb-4 rounded-2xl border border-[#34372f] bg-panel px-4 py-4 text-white"
            />
            <View className="mb-6 rounded-2xl bg-panel p-4">
              <Text className="mb-1 font-semibold text-white">Video · Best quality</Text>
              <Text className="text-sm text-muted">MP4 · Studio default download folder</Text>
            </View>
            <Pressable
              disabled={busy || !url.trim()}
              onPress={() => void start()}
              className="flex-row items-center justify-center rounded-2xl bg-lime py-4 opacity-100"
            >
              <Download size={18} color={colors.ink} />
              <Text className="ml-2 font-bold text-ink">
                {busy ? "Sending to Studio…" : "Start download"}
              </Text>
            </Pressable>
          </View>
        ) : tab === "settings" ? (
          <View>
            <Text className="mb-2 text-3xl font-bold text-white">Connection</Text>
            <Text className="mb-7 text-sm text-muted">Paired with your local Studio server.</Text>
            <View className="mb-4 rounded-2xl bg-panel p-4">
              <Text className="mb-1 text-xs font-bold uppercase tracking-widest text-muted">
                STUDIO ADDRESS
              </Text>
              <Text className="text-base font-semibold text-white">{pairing.baseUrl}</Text>
            </View>
            <Pressable
              onPress={() => {
                void SecureStore.deleteItemAsync("ytd-studio-pairing-v1");
                setPairing(null);
                setRows([]);
              }}
              className="mt-2 rounded-2xl border border-[#393c34] py-4"
            >
              <Text className="text-center font-semibold text-white">Disconnect Studio</Text>
            </Pressable>
            <View className="mt-8 flex-row">
              <CircleHelp color={colors.muted} size={17} />
              <Text className="ml-2 flex-1 text-sm leading-5 text-muted">
                If Studio is unreachable, check both devices are on the same network and allow local
                network access in your firewall.
              </Text>
            </View>
          </View>
        ) : (
          <>
            <View className="mb-7 flex-row items-end justify-between">
              <View>
                <Text className="mb-1 text-3xl font-bold text-white">Downloads</Text>
                <Text className="text-sm text-muted">
                  {active ? `${active} in progress` : "Your Studio library"}
                </Text>
              </View>
              <View className="rounded-full bg-panel px-3 py-2">
                <Text className="text-xs font-semibold text-muted">{rows.length} ITEMS</Text>
              </View>
            </View>
            {error ? (
              <View className="mb-4 rounded-xl bg-[#3b2923] p-3">
                <Text className="text-sm text-[#ffb59c]">{error}</Text>
              </View>
            ) : null}
            {rows.length === 0 ? (
              <View className="items-center rounded-3xl border border-dashed border-[#34372f] px-6 py-12">
                <Film color={colors.muted} size={35} />
                <Text className="mb-1 mt-4 font-semibold text-white">Nothing here yet</Text>
                <Text className="text-center text-sm text-muted">
                  Start a download and it will appear here.
                </Text>
              </View>
            ) : (
              rows.map((item) => (
                <View key={item.id} className="mb-3 rounded-2xl bg-panel p-4">
                  <View className="mb-3 flex-row items-start justify-between">
                    <View className="mr-3 flex-1">
                      <Text numberOfLines={2} className="font-semibold leading-5 text-white">
                        {item.title}
                      </Text>
                      <Text className="mt-1 text-xs text-muted">
                        {statusLabel[item.status]}
                        {item.status === "downloading"
                          ? ` · ${item.speed || ""} ${item.eta ? `· ${item.eta} left` : ""}`
                          : ""}
                      </Text>
                    </View>
                    {item.status === "completed" ? (
                      <Check color={colors.lime} size={19} />
                    ) : item.status === "downloading" ? (
                      <Pressable
                        onPress={() => void cancel(item)}
                        className="rounded-full bg-[#30332d] p-2"
                      >
                        <X size={15} color={colors.white} />
                      </Pressable>
                    ) : null}
                  </View>
                  {["queued", "downloading", "post-processing"].includes(item.status) ? (
                    <View className="h-1.5 overflow-hidden rounded-full bg-[#32352e]">
                      <View
                        className="h-full rounded-full bg-lime"
                        style={{ width: `${Math.max(3, item.progress)}%` }}
                      />
                    </View>
                  ) : null}
                  {item.error ? (
                    <Text className="mt-2 text-xs text-[#ff9e80]">{item.error}</Text>
                  ) : null}
                  {item.status === "completed" ? (
                    <Pressable
                      onPress={() => setPlaying(item)}
                      className="mt-3 flex-row items-center"
                    >
                      <Play size={14} color={colors.lime} fill={colors.lime} />
                      <Text className="ml-2 text-sm font-bold text-lime">Play</Text>
                    </Pressable>
                  ) : null}
                </View>
              ))
            )}
          </>
        )}
      </ScrollView>
      {pairing ? (
        <View className="flex-row border-t border-[#292c26] bg-ink px-5 pb-5 pt-3">
          {(
            [
              ["downloads", Film, "Library"],
              ["add", Link2, "Add link"],
              ["settings", Smartphone, "Connection"],
            ] as const
          ).map(([name, Icon, label]) => (
            <Pressable key={name} onPress={() => setTab(name)} className="flex-1 items-center py-1">
              <Icon color={tab === name ? colors.lime : colors.muted} size={19} />
              <Text
                className={`mt-1 text-[11px] ${tab === name ? "font-bold text-lime" : "text-muted"}`}
              >
                {label}
              </Text>
            </Pressable>
          ))}
        </View>
      ) : null}
    </View>
  );
}

function PairInput({
  onSubmit,
  disabled,
}: {
  onSubmit: (value: string) => Promise<void>;
  disabled: boolean;
}) {
  const [value, setValue] = useState("");
  return (
    <>
      <TextInput
        value={value}
        onChangeText={setValue}
        autoCapitalize="none"
        multiline
        numberOfLines={3}
        placeholder="Paste the QR payload JSON"
        placeholderTextColor="#73766e"
        className="mb-3 rounded-2xl border border-[#34372f] bg-panel px-4 py-4 text-sm text-white"
      />
      <Pressable
        disabled={disabled}
        onPress={() => void onSubmit(value.trim())}
        className="flex-row items-center justify-center rounded-2xl border border-[#393c34] py-4"
      >
        {disabled ? <ActivityIndicator color={colors.lime} /> : null}
        <Text className="text-center font-semibold text-white">
          {disabled ? "Connecting…" : "Connect manually"}
        </Text>
      </Pressable>
    </>
  );
}
