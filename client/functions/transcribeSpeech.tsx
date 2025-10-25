import { Audio } from "expo-av";
import { MutableRefObject } from "react";
import * as FileSystem from "expo-file-system";
import { Platform } from "react-native";
import * as Device from "expo-device";
import { readBlobAsBase64 } from "./readBlobAsBase64";

export const transcribeSpeech = async (
  audioRecordingRef: MutableRefObject<Audio.Recording | null>
) => {
  try {
    // Stop any audio recording before transcribing
    await Audio.setAudioModeAsync({
      allowsRecordingIOS: false,
      playsInSilentModeIOS: false,
    });

    const recording = audioRecordingRef.current;
    if (!recording) {
      console.error("No recording found in reference.");
      return undefined;
    }

    // Safely stop and unload recording
    try {
      await recording.stopAndUnloadAsync();
    } catch (stopErr) {
      console.warn("Recording may already be stopped:", stopErr);
    }

    const recordingUri = recording.getURI();
    if (!recordingUri) {
      console.error("Recording URI not found!");
      return undefined;
    }

    let base64Uri = "";

    // Convert file to Base64 depending on platform
    if (Platform.OS === "web") {
      try {
        const response = await fetch(recordingUri);
        const blob = await response.blob();
        const foundBase64 = (await readBlobAsBase64(blob)) as string;
        base64Uri = foundBase64.split("base64,")[1];
      } catch (err) {
        console.error("Error converting blob to base64:", err);
        return undefined;
      }
    } else {
      base64Uri = await FileSystem.readAsStringAsync(recordingUri, {
        encoding: "base64",
      });
    }

    // Reset ref for next recording
    audioRecordingRef.current = new Audio.Recording();

    const audioConfig = {
      encoding:
        Platform.OS === "android"
          ? "AMR_WB"
          : Platform.OS === "web"
          ? "WEBM_OPUS"
          : "LINEAR16",
      sampleRateHertz:
        Platform.OS === "android"
          ? 16000
          : Platform.OS === "web"
          ? 48000
          : 44100,
      languageCode: "en-US",
    };

    // ✅ Determine correct server IP
    let host = "localhost";
    if (Platform.OS === "android") host = "10.0.2.2"; // Android emulator
    else if (Device.isDevice) host = process.env.LOCAL_DEV_IP || "192.168.1.5"; // Replace with your local IP

    const serverUrl = `http://${host}:4000`;

    const payload = {
      audioUrl: base64Uri,
      config: audioConfig,
    };

    const serverResponse = await fetch(`${serverUrl}/speech-to-text`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    });

    const responseJson = await serverResponse.json();

    if (!responseJson || !responseJson.results) {
      console.error("Invalid server response:", responseJson);
      return undefined;
    }

    const transcript =
      responseJson.results?.[0]?.alternatives?.[0]?.transcript || "";
    return transcript || undefined;
  } catch (e) {
    console.error("Failed to transcribe speech!", e);
    return undefined;
  }
};
