import "./global.css";
import { useCallback, useEffect, useMemo, useState } from "react";
import {
  ActivityIndicator,
  Image,
  Pressable,
  ScrollView,
  StatusBar,
  Text,
  TextInput,
  View,
} from "react-native";
import { SafeAreaProvider, SafeAreaView } from "react-native-safe-area-context";

import { CameraView, useCameraPermissions } from "expo-camera";
import * as Crypto from "expo-crypto";
import * as SecureStore from "expo-secure-store";
import { StatusBar as ExpoStatusBar } from "expo-status-bar";
import { VideoView, useVideoPlayer } from "expo-video";

import {
  Check,
  ChevronLeft,
  CircleHelp,
  Download,
  Film,
  Link2,
  Play,
  QrCode,
  RefreshCw,
  Smartphone,
  X,
} from "lucide-react-native";

import type {
  DownloadOptions,
  SubtitleTrack,
} from "./src/components/AddDownloadOptions";

import {
  AddDownloadOptions,
  DEFAULT_DOWNLOAD_OPTIONS,
} from "./src/components/AddDownloadOptions";
import { BrandIcon } from "./src/components/BrandIcon";

type Pairing = {
  type: "ytd-studio-pairing";
  version: 1;
  baseUrl: string;
  token: string;
};
type DownloadRow = {
  id: string;
  title: string;
  thumbnail: string | null;
  status:
    | "queued"
    | "downloading"
    | "post-processing"
    | "completed"
    | "error"
    | "cancelled";
  progress: number;
  speed: string;
  eta: string;
  error: string | null;
  mediaUrl: string | null;
};
type Tab = "downloads" | "add" | "settings";
type PlayerSubtitleTrack = {
  id: string;
  label: string;
  language: string;
  source: "embedded" | "sidecar";
};

function parseVttCues(
  vtt: string,
): Array<{ start: number; end: number; text: string }> {
  const toSeconds = (value: string) => {
    const normalized = value.replace(",", ".");
    const parts = normalized.split(":").map(Number);
    return parts.reduce((total, part) => total * 60 + part, 0);
  };
  return vtt
    .replace(/^\uFEFF?WEBVTT[^\n]*\n/, "")
    .split(/\n\s*\n/)
    .flatMap((block) => {
      const lines = block.trim().split("\n");
      const timingIndex = lines.findIndex((line) => line.includes("-->"));
      if (timingIndex < 0) return [];
      const timing = lines[timingIndex]?.split("-->");
      if (!timing?.[0] || !timing[1]) return [];
      const start = toSeconds(timing[0].trim());
      const end = toSeconds(timing[1].trim().split(/\s+/)[0] ?? "");
      const text = lines
        .slice(timingIndex + 1)
        .join("\n")
        .replace(/<[^>]*>/g, "")
        .trim();
      return text ? [{ start, end, text }] : [];
    });
}

const colors = {
  brand: "#fb3748",
  primary: "#c81d25",
  ink: "#0a0a0a",
  panel: "#171717",
  surface: "#262626",
  muted: "#a3a3a3",
  white: "#fafafa",
};
const DEVICE_ID_KEY = "ytd-studio-device-id-v1";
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
  return {
    type: value.type,
    version: 1,
    baseUrl: url.origin,
    token: value.token,
  };
}

function Player({
  item,
  pairing,
  deviceId,
  onClose,
}: {
  item: DownloadRow;
  pairing: Pairing;
  deviceId: string;
  onClose: () => void;
}) {
  const source = item.mediaUrl ? `${pairing.baseUrl}${item.mediaUrl}` : null;
  const authHeaders = useMemo(
    () => ({
      Authorization: `Bearer ${pairing.token}`,
      "X-YTD-Device-Id": deviceId,
      "X-YTD-Device-Name": "Android phone",
    }),
    [deviceId, pairing.token],
  );
  const player = useVideoPlayer(
    source ? { uri: source, headers: authHeaders } : null,
    (instance) => instance.play(),
  );
  const [status, setStatus] = useState("Preparing media request…");
  const [playerError, setPlayerError] = useState("");
  const [subtitleTracks, setSubtitleTracks] = useState<PlayerSubtitleTrack[]>(
    [],
  );
  const [selectedSubtitleId, setSelectedSubtitleId] = useState<string | null>(
    null,
  );
  const [subtitleCues, setSubtitleCues] = useState<
    Array<{ start: number; end: number; text: string }>
  >([]);
  const [playhead, setPlayhead] = useState(0);
  const mediaPath = item.mediaUrl?.replace(/^\/api\/media\//, "") ?? "";
  const selectedCue = subtitleCues.find(
    (cue) => playhead >= cue.start && playhead <= cue.end,
  );
  useEffect(() => {
    let active = true;
    if (!source) {
      setPlayerError("Studio did not provide a media URL for this download.");
      return;
    }
    setStatus("Checking the completed media on Studio…");
    void fetch(source, {
      headers: { ...authHeaders, Range: "bytes=0-0" },
      signal: AbortSignal.timeout(10000),
    })
      .then(async (response) => {
        if (!response.ok && response.status !== 206) {
          throw new Error(
            `Studio media request returned HTTP ${response.status}${response.status === 401 ? " (pairing token rejected)" : response.status === 404 ? " (file missing or download no longer completed)" : ""}.`,
          );
        }
        await response.body?.cancel();
        if (active) setStatus("Connected to Studio. Loading video…");
      })
      .catch((cause: unknown) => {
        if (active)
          setPlayerError(
            `${cause instanceof Error ? cause.message : "Could not request media from Studio."} Check the Studio address, Wi-Fi, and PC firewall.`,
          );
      });
    return () => {
      active = false;
    };
  }, [authHeaders, source]);
  useEffect(() => {
    const subscription = player.addListener(
      "statusChange",
      ({ status: nextStatus, error }) => {
        if (nextStatus === "readyToPlay") setStatus("Video ready");
        else if (nextStatus === "loading") setStatus("Loading video stream…");
        else if (nextStatus === "error")
          setPlayerError(
            error?.message ??
              "The Android video decoder could not play this media format.",
          );
      },
    );
    return () => subscription.remove();
  }, [player]);
  useEffect(() => {
    const subscription = player.addListener("timeUpdate", ({ currentTime }) =>
      setPlayhead(currentTime),
    );
    return () => subscription.remove();
  }, [player]);
  useEffect(() => {
    if (!source || !mediaPath) return;
    let active = true;
    void fetch(`${pairing.baseUrl}/api/media/${mediaPath}/subtitles`, {
      headers: authHeaders,
    })
      .then(async (response) => {
        if (!response.ok) throw new Error("Could not load subtitle tracks.");
        const body = (await response.json()) as {
          tracks?: PlayerSubtitleTrack[];
        };
        if (active)
          setSubtitleTracks(Array.isArray(body.tracks) ? body.tracks : []);
      })
      .catch(() => {
        if (active) setSubtitleTracks([]);
      });
    return () => {
      active = false;
    };
  }, [authHeaders, mediaPath, pairing.baseUrl, source]);
  useEffect(() => {
    if (!selectedSubtitleId || !mediaPath) {
      setSubtitleCues([]);
      return;
    }
    let active = true;
    void fetch(
      `${pairing.baseUrl}/api/media/${mediaPath}/subtitles/${encodeURIComponent(selectedSubtitleId)}`,
      { headers: authHeaders },
    )
      .then(async (response) => {
        if (!response.ok)
          throw new Error("Could not load this subtitle track.");
        return response.text();
      })
      .then((vtt) => {
        if (active) setSubtitleCues(parseVttCues(vtt));
      })
      .catch(() => {
        if (active) setSubtitleCues([]);
      });
    return () => {
      active = false;
    };
  }, [authHeaders, mediaPath, pairing.baseUrl, selectedSubtitleId]);
  return (
    <SafeAreaView edges={["top", "bottom"]} className="flex-1 bg-ink px-5 pt-3">
      <Pressable
        onPress={onClose}
        className="mb-8 h-11 w-11 items-center justify-center rounded-full bg-panel"
      >
        <ChevronLeft color={colors.white} />
      </Pressable>
      <Text className="mb-2 text-xs font-bold uppercase tracking-[3px] text-brand">
        NOW PLAYING
      </Text>
      <Text
        numberOfLines={2}
        className="mb-5 text-3xl font-bold text-foreground"
      >
        {item.title}
      </Text>
      <View
        style={{
          height: 280,
          width: "100%",
          backgroundColor: colors.panel,
          borderRadius: 16,
          overflow: "hidden",
        }}
      >
        <VideoView
          player={player}
          nativeControls
          contentFit="contain"
          style={{ flex: 1 }}
        />
        {selectedCue ? (
          <View
            pointerEvents="none"
            className="absolute bottom-5 left-4 right-4 items-center"
          >
            <Text className="rounded bg-black/80 px-3 py-2 text-center text-base font-semibold text-white">
              {selectedCue.text}
            </Text>
          </View>
        ) : null}
        {player.status !== "readyToPlay" && !playerError ? (
          <View
            pointerEvents="none"
            className="absolute inset-0 items-center justify-center bg-[#0a0a0a]/70"
          >
            <ActivityIndicator color={colors.brand} />
            <Text className="mt-3 px-5 text-center text-sm text-foreground">
              {status}
            </Text>
          </View>
        ) : null}
      </View>
      {subtitleTracks.length > 0 ? (
        <View className="mt-4">
          <Text className="mb-2 text-xs font-bold uppercase tracking-widest text-muted">
            Subtitles
          </Text>
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={{ gap: 8 }}
          >
            <Pressable
              onPress={() => setSelectedSubtitleId(null)}
              className={`rounded-full px-4 py-2 ${selectedSubtitleId === null ? "bg-brand" : "bg-panel"}`}
            >
              <Text className="text-sm text-white">Off</Text>
            </Pressable>
            {subtitleTracks.map((track) => (
              <Pressable
                key={track.id}
                onPress={() => setSelectedSubtitleId(track.id)}
                className={`rounded-full px-4 py-2 ${selectedSubtitleId === track.id ? "bg-brand" : "bg-panel"}`}
              >
                <Text className="text-sm text-white">{track.label}</Text>
              </Pressable>
            ))}
          </ScrollView>
        </View>
      ) : null}
      {playerError ? (
        <View className="mt-4 rounded-xl bg-[#2d1616] p-4">
          <Text className="mb-1 font-bold text-[#fca5a5]">Playback error</Text>
          <Text className="text-sm leading-5 text-[#fca5a5]">
            {playerError}
          </Text>
          <Text selectable className="mt-2 text-xs text-muted">
            {source ?? "No media URL"}
          </Text>
        </View>
      ) : (
        <Text className="mt-4 text-sm text-muted">
          {status} · Seeking streams directly from Studio.
        </Text>
      )}
    </SafeAreaView>
  );
}

export default function App() {
  const [pairing, setPairing] = useState<Pairing | null>(null);
  const [pairingLoaded, setPairingLoaded] = useState(false);
  const [deviceId, setDeviceId] = useState("");
  const [rows, setRows] = useState<DownloadRow[]>([]);
  const [tab, setTab] = useState<Tab>("downloads");
  const [url, setUrl] = useState("");
  const [downloadOptions, setDownloadOptions] = useState<DownloadOptions>(
    DEFAULT_DOWNLOAD_OPTIONS,
  );
  const [availableSubtitleTracks, setAvailableSubtitleTracks] = useState<
    SubtitleTrack[]
  >([]);
  const [subtitleTracksLoading, setSubtitleTracksLoading] = useState(false);
  const [subtitleTracksError, setSubtitleTracksError] = useState("");
  const [busy, setBusy] = useState(false);
  const [scan, setScan] = useState(false);
  const [playing, setPlaying] = useState<DownloadRow | null>(null);
  const [permission, requestPermission] = useCameraPermissions();
  const [error, setError] = useState("");
  const [cameraError, setCameraError] = useState("");
  const [pairingBusy, setPairingBusy] = useState(false);

  useEffect(() => {
    void Promise.all([
      SecureStore.getItemAsync("ytd-studio-pairing-v1"),
      SecureStore.getItemAsync(DEVICE_ID_KEY),
    ])
      .then(async ([savedPairing, savedDeviceId]) => {
        if (savedDeviceId) {
          setDeviceId(savedDeviceId);
        } else {
          const nextDeviceId = `android-${Crypto.randomUUID()}`;
          setDeviceId(nextDeviceId);
          await SecureStore.setItemAsync(DEVICE_ID_KEY, nextDeviceId);
        }
        if (savedPairing) {
          try {
            setPairing(parsePairing(savedPairing));
          } catch {
            void SecureStore.deleteItemAsync("ytd-studio-pairing-v1");
          }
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
          ...(deviceId ? { "X-YTD-Device-Id": deviceId } : {}),
          "X-YTD-Device-Name": "Android phone",
          ...init.headers,
        },
      });
      const body = await response.json();
      if (!response.ok)
        throw new Error(body.error ?? `Studio returned ${response.status}`);
      return body;
    },
    [deviceId, pairing],
  );

  const refresh = useCallback(async () => {
    if (!pairing) return;
    try {
      setRows(await request("/api/downloads"));
      setError("");
    } catch (cause) {
      setError(
        cause instanceof Error ? cause.message : "Could not reach Studio.",
      );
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
        throw new Error(
          "Studio did not respond. Check that both devices share the same Wi-Fi.",
        );
      setPairing(candidate);
      await SecureStore.setItemAsync(
        "ytd-studio-pairing-v1",
        JSON.stringify(candidate),
      );
      setScan(false);
      setTab("downloads");
      setError("");
    } catch (cause) {
      setError(
        cause instanceof Error ? cause.message : "Invalid pairing code.",
      );
    } finally {
      setPairingBusy(false);
    }
  };

  const fetchSubtitleTracks = useCallback(
    async (targetUrl?: string) => {
      const trimmed = (targetUrl ?? url).trim();
      if (!/^https?:\/\//i.test(trimmed)) {
        setSubtitleTracksError(
          "Paste a valid http(s) link first to load subtitles.",
        );
        return;
      }
      setSubtitleTracksLoading(true);
      setSubtitleTracksError("");
      try {
        const metadata = (await request(
          `/api/metadata?url=${encodeURIComponent(trimmed)}`,
        )) as {
          subtitleTracks?: SubtitleTrack[];
        };
        const tracks = Array.isArray(metadata.subtitleTracks)
          ? metadata.subtitleTracks
          : [];
        setAvailableSubtitleTracks(tracks);
        if (tracks.length === 0) {
          setSubtitleTracksError("No subtitles were found for this link.");
        }
      } catch (cause) {
        setSubtitleTracksError(
          cause instanceof Error
            ? cause.message
            : "Could not load subtitle languages.",
        );
      } finally {
        setSubtitleTracksLoading(false);
      }
    },
    [request, url],
  );

  const handleUrlChange = (nextUrl: string) => {
    setUrl(nextUrl);
    if (availableSubtitleTracks.length > 0 || subtitleTracksError) {
      setAvailableSubtitleTracks([]);
      setSubtitleTracksError("");
    }
    if (downloadOptions.subtitleTracks?.length) {
      setDownloadOptions((current) => ({ ...current, subtitleTracks: [] }));
    }
    if (
      downloadOptions.mode === "video" &&
      downloadOptions.embedSubtitles &&
      /^https?:\/\/\S+\.\S+/i.test(nextUrl.trim())
    ) {
      void fetchSubtitleTracks(nextUrl);
    }
  };

  const handleToggleSubtitles = (enabled: boolean) => {
    setDownloadOptions((current) => ({
      ...current,
      embedSubtitles: enabled,
      ...(enabled ? {} : { subtitleTracks: [] }),
    }));
    if (
      enabled &&
      availableSubtitleTracks.length === 0 &&
      /^https?:\/\//i.test(url.trim())
    ) {
      void fetchSubtitleTracks();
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
      const optionsPayload: DownloadOptions = {
        ...downloadOptions,
        subtitleTracks:
          downloadOptions.mode === "video" &&
          downloadOptions.embedSubtitles &&
          downloadOptions.subtitleTracks?.length
            ? downloadOptions.subtitleTracks
            : undefined,
      };
      const result = await request("/api/downloads", {
        method: "POST",
        body: JSON.stringify({
          id,
          url: url.trim(),
          options: optionsPayload,
        }),
      });
      if (!result.started)
        throw new Error("Studio could not start this download.");
      setUrl("");
      setAvailableSubtitleTracks([]);
      setSubtitleTracksError("");
      setDownloadOptions((current) => ({ ...current, subtitleTracks: [] }));
      setTab("downloads");
      await refresh();
    } catch (cause) {
      setError(
        cause instanceof Error ? cause.message : "Could not start download.",
      );
    } finally {
      setBusy(false);
    }
  };

  const cancel = async (item: DownloadRow) => {
    try {
      await request(`/api/downloads/${encodeURIComponent(item.id)}/cancel`, {
        method: "POST",
      });
      await refresh();
    } catch (cause) {
      setError(
        cause instanceof Error ? cause.message : "Could not cancel download.",
      );
    }
  };

  const active = useMemo(
    () =>
      rows.filter((item) =>
        ["queued", "downloading", "post-processing"].includes(item.status),
      ).length,
    [rows],
  );

  if (!pairingLoaded)
    return (
      <View className="flex-1 items-center justify-center bg-ink">
        <ExpoStatusBar style="light" />
        <ActivityIndicator color={colors.brand} />
        <Text className="mt-3 text-sm text-muted">
          Restoring Studio connection…
        </Text>
      </View>
    );

  if (playing && pairing)
    return (
      <SafeAreaProvider>
        <View className="flex-1 bg-ink">
          <ExpoStatusBar style="light" />
          <Player
            item={playing}
            pairing={pairing}
            deviceId={deviceId}
            onClose={() => setPlaying(null)}
          />
        </View>
      </SafeAreaProvider>
    );
  if (scan)
    return (
      <SafeAreaProvider>
        <SafeAreaView edges={["top", "bottom"]} className="flex-1 bg-ink">
          <ExpoStatusBar style="light" />
          <View className="flex-row items-center px-5 pt-3">
            <Pressable onPress={() => setScan(false)}>
              <ChevronLeft color={colors.white} />
            </Pressable>
            <Text className="ml-3 text-xl font-bold text-white">
              Scan pairing code
            </Text>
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
              <QrCode color={colors.brand} size={48} />
              <Text className="my-5 text-center text-foreground">
                {permission?.canAskAgain === false
                  ? "Camera permission is blocked. Enable it in Android Settings → Apps → YTD Studio Remote → Permissions."
                  : "Camera access is needed to scan Studio’s QR code."}
              </Text>
              <Pressable
                onPress={() => void requestPermission()}
                className="rounded-full bg-primary px-6 py-4"
              >
                <Text className="font-bold text-foreground">
                  {permission?.canAskAgain === false
                    ? "Open Android Settings"
                    : "Allow camera"}
                </Text>
              </Pressable>
            </View>
          )}
          {cameraError ? (
            <Text className="px-5 pb-5 text-center text-[#ff9e80]">
              Camera error: {cameraError}
            </Text>
          ) : null}
        </SafeAreaView>
      </SafeAreaProvider>
    );

  return (
    <SafeAreaProvider>
      <SafeAreaView edges={["top", "bottom"]} className="flex-1 bg-ink">
        <ExpoStatusBar style="light" />
        <StatusBar barStyle="light-content" />
        <ScrollView
          className="flex-1"
          contentContainerStyle={{
            paddingHorizontal: 22,
            paddingTop: 18,
            paddingBottom: 28,
          }}
        >
          <View className="mb-9 flex-row items-center justify-between">
            <View className="flex-row items-center">
              <View className="mr-3">
                <BrandIcon size={44} />
              </View>
              <View>
                <Text className="text-xs font-bold uppercase tracking-[3px] text-brand">
                  YTD STUDIO
                </Text>
                <Text className="text-lg font-bold text-foreground">
                  Remote
                </Text>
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
                <Smartphone size={30} color={colors.brand} />
              </View>
              <Text className="mb-3 text-4xl font-bold leading-[44px] text-foreground">
                Your downloads,{"\n"}within reach.
              </Text>
              <Text className="mb-8 text-base leading-6 text-muted">
                Connect to Studio on your computer to manage downloads and
                stream your videos.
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
                className="mb-3 flex-row items-center justify-center rounded-2xl bg-primary py-4"
              >
                <QrCode size={19} color={colors.white} />
                <Text className="ml-2 font-bold text-foreground">
                  Scan Studio QR code
                </Text>
              </Pressable>
              <Text className="mb-4 mt-6 text-xs font-bold uppercase tracking-[2px] text-muted">
                OR ENTER PAIRING PAYLOAD
              </Text>
              <PairInput disabled={pairingBusy} onSubmit={pair} />
              {error ? (
                <View className="mt-3 rounded-xl bg-[#2d1616] p-3">
                  <Text className="text-sm text-[#fca5a5]">{error}</Text>
                </View>
              ) : null}
              <Text className="mt-5 text-xs leading-5 text-muted">
                In Studio, open Settings → Remote access and scan the pairing QR
                code. Keep both devices on the same Wi-Fi.
              </Text>
            </View>
          ) : tab === "add" ? (
            <View>
              <Text className="mb-2 text-3xl font-bold text-white">
                New download
              </Text>
              <Text className="mb-7 text-sm text-muted">
                Paste a video or playlist link.
              </Text>
              <TextInput
                value={url}
                onChangeText={handleUrlChange}
                autoCapitalize="none"
                autoCorrect={false}
                keyboardType="url"
                placeholder="https://…"
                placeholderTextColor="#737373"
                className="mb-4 rounded-2xl border border-border bg-panel px-4 py-4 text-foreground"
              />
              <AddDownloadOptions
                options={downloadOptions}
                onChange={setDownloadOptions}
                availableSubtitleTracks={availableSubtitleTracks}
                subtitleTracksLoading={subtitleTracksLoading}
                subtitleTracksError={subtitleTracksError}
                onFetchSubtitleTracks={() => void fetchSubtitleTracks()}
                onToggleSubtitles={handleToggleSubtitles}
              />
              <Pressable
                disabled={busy || !url.trim()}
                onPress={() => void start()}
                className="flex-row items-center justify-center rounded-2xl bg-primary py-4 opacity-100"
              >
                <Download size={18} color={colors.white} />
                <Text className="ml-2 font-bold text-foreground">
                  {busy ? "Fetching info & starting…" : "Start download"}
                </Text>
              </Pressable>
            </View>
          ) : tab === "settings" ? (
            <View>
              <Text className="mb-2 text-3xl font-bold text-white">
                Connection
              </Text>
              <Text className="mb-7 text-sm text-muted">
                Paired with your local Studio server.
              </Text>
              <View className="mb-4 rounded-2xl bg-panel p-4">
                <Text className="mb-1 text-xs font-bold uppercase tracking-widest text-muted">
                  STUDIO ADDRESS
                </Text>
                <Text className="text-base font-semibold text-white">
                  {pairing.baseUrl}
                </Text>
              </View>
              <Pressable
                onPress={() => {
                  void SecureStore.deleteItemAsync("ytd-studio-pairing-v1");
                  setPairing(null);
                  setRows([]);
                }}
                className="mt-2 rounded-2xl border border-border py-4"
              >
                <Text className="text-center font-semibold text-foreground">
                  Disconnect Studio
                </Text>
              </Pressable>
              <View className="mt-8 flex-row">
                <CircleHelp color={colors.muted} size={17} />
                <Text className="ml-2 flex-1 text-sm leading-5 text-muted">
                  If Studio is unreachable, check both devices are on the same
                  network and allow local network access in your firewall.
                </Text>
              </View>
            </View>
          ) : (
            <>
              <View className="mb-7 flex-row items-end justify-between">
                <View>
                  <Text className="mb-1 text-3xl font-bold text-white">
                    Downloads
                  </Text>
                  <Text className="text-sm text-muted">
                    {active ? `${active} in progress` : "Your Studio library"}
                  </Text>
                </View>
                <View className="rounded-full bg-panel px-3 py-2">
                  <Text className="text-xs font-semibold text-muted">
                    {rows.length} ITEMS
                  </Text>
                </View>
              </View>
              {error ? (
                <View className="mb-4 rounded-xl bg-[#2d1616] p-3">
                  <Text className="text-sm text-[#fca5a5]">{error}</Text>
                </View>
              ) : null}
              {rows.length === 0 ? (
                <View className="items-center rounded-3xl border border-dashed border-border px-6 py-12">
                  <Film color={colors.muted} size={35} />
                  <Text className="mb-1 mt-4 font-semibold text-white">
                    Nothing here yet
                  </Text>
                  <Text className="text-center text-sm text-muted">
                    Start a download and it will appear here.
                  </Text>
                </View>
              ) : (
                rows.map((item) => (
                  <View key={item.id} className="mb-3 rounded-2xl bg-panel p-4">
                    <View className="mb-3 flex-row items-start justify-between">
                      {item.thumbnail ? (
                        <Image
                          source={{ uri: item.thumbnail }}
                          resizeMode="cover"
                          style={{
                            width: 64,
                            height: 42,
                            borderRadius: 10,
                            marginRight: 12,
                          }}
                        />
                      ) : (
                        <View
                          className="mr-3 items-center justify-center rounded-[10px] bg-surface"
                          style={{ width: 64, height: 42 }}
                        >
                          <Film color={colors.muted} size={18} />
                        </View>
                      )}
                      <View className="mr-3 flex-1">
                        <Text
                          numberOfLines={2}
                          className="font-semibold leading-5 text-white"
                        >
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
                        <Check color={colors.brand} size={19} />
                      ) : item.status === "downloading" ? (
                        <Pressable
                          onPress={() => void cancel(item)}
                          className="rounded-full bg-surface p-2"
                        >
                          <X size={15} color={colors.white} />
                        </Pressable>
                      ) : null}
                    </View>
                    {["queued", "downloading", "post-processing"].includes(
                      item.status,
                    ) ? (
                      <View className="h-1.5 overflow-hidden rounded-full bg-surface">
                        <View
                          className="h-full rounded-full bg-brand"
                          style={{ width: `${Math.max(3, item.progress)}%` }}
                        />
                      </View>
                    ) : null}
                    {item.error ? (
                      <Text className="mt-2 text-xs text-[#fca5a5]">
                        {item.error}
                      </Text>
                    ) : null}
                    {item.status === "completed" ? (
                      <Pressable
                        onPress={() => setPlaying(item)}
                        className="mt-3 flex-row items-center"
                      >
                        <Play
                          size={14}
                          color={colors.brand}
                          fill={colors.brand}
                        />
                        <Text className="ml-2 text-sm font-bold text-brand">
                          Play
                        </Text>
                      </Pressable>
                    ) : null}
                  </View>
                ))
              )}
            </>
          )}
        </ScrollView>
        {pairing ? (
          <View className="flex-row border-t border-border bg-ink px-5 pb-5 pt-3">
            {(
              [
                ["downloads", Film, "Library"],
                ["add", Link2, "Add link"],
                ["settings", Smartphone, "Connection"],
              ] as const
            ).map(([name, Icon, label]) => (
              <Pressable
                key={name}
                onPress={() => setTab(name)}
                className="flex-1 items-center py-1"
              >
                <Icon
                  color={tab === name ? colors.brand : colors.muted}
                  size={19}
                />
                <Text
                  className={`mt-1 text-[11px] ${tab === name ? "font-bold text-brand" : "text-muted"}`}
                >
                  {label}
                </Text>
              </Pressable>
            ))}
          </View>
        ) : null}
      </SafeAreaView>
    </SafeAreaProvider>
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
        placeholderTextColor="#737373"
        className="mb-3 rounded-2xl border border-border bg-panel px-4 py-4 text-sm text-foreground"
      />
      <Pressable
        disabled={disabled}
        onPress={() => void onSubmit(value.trim())}
        className="flex-row items-center justify-center rounded-2xl border border-border py-4"
      >
        {disabled ? <ActivityIndicator color={colors.brand} /> : null}
        <Text className="text-center font-semibold text-foreground">
          {disabled ? "Connecting…" : "Connect manually"}
        </Text>
      </Pressable>
    </>
  );
}
