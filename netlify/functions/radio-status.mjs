const headers = {
  "content-type": "application/json; charset=utf-8",
  "cache-control": "no-store"
};

function validPublicStream(value) {
  if (!value) return "";
  try {
    const url = new URL(value);
    if (url.protocol !== "https:") return "";
    if (url.username || url.password) return "";
    if (url.hostname === "localhost" || url.hostname.endsWith(".local")) return "";
    return url.toString();
  } catch {
    return "";
  }
}

export default async () => {
  const data = {
    stationName: process.env.RADIO_STATION_NAME || "UnseenSeven Radio",
    tagline: process.env.RADIO_STATION_TAGLINE || "Music • Frequency • Discovery",
    nowPlayingTitle: process.env.RADIO_NOW_PLAYING_TITLE || "",
    nowPlayingArtist: process.env.RADIO_NOW_PLAYING_ARTIST || "",
    streamUrl: validPublicStream(process.env.RADIO_PRIMARY_STREAM_URL),
    backupStreamUrl: validPublicStream(process.env.RADIO_BACKUP_STREAM_URL)
  };
  return new Response(JSON.stringify(data), { status: 200, headers });
};
