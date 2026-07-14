package com.qaahiroz.music.plugins

import android.net.Uri
import android.os.Handler
import android.os.Looper
import androidx.media3.common.MediaItem
import androidx.media3.common.PlaybackException
import androidx.media3.common.Player
import androidx.media3.exoplayer.ExoPlayer
import com.getcapacitor.JSArray
import com.getcapacitor.JSObject
import com.getcapacitor.Plugin
import com.getcapacitor.PluginCall
import com.getcapacitor.PluginMethod
import com.getcapacitor.annotation.CapacitorPlugin
import com.qaahiroz.music.services.AudioBackgroundService

/**
 * Capacitor Plugin for Audio Playback
 * Bridges React frontend with ExoPlayer (Media3) backend
 * Provides 16ms high-frequency polling for ultra-synced lyrics
 */
@CapacitorPlugin(name = "AudioPlayer")
class AudioPlayerPlugin : Plugin() {

    private var player: ExoPlayer? = null
    private var positionHandler: Handler? = null
    private var positionRunnable: Runnable? = null
    private var isPositionPolling = false
    private val mainHandler = Handler(Looper.getMainLooper())

    // Polling interval in milliseconds (16ms for ~60fps)
    private val POSITION_POLL_INTERVAL_MS = 16L

    override fun load() {
        super.load()
        initializePlayer()
        startPositionPolling()
    }

    override fun handleOnStart() {
        super.handleOnStart()
        // Resume position polling when app comes to foreground
        if (!isPositionPolling) {
            startPositionPolling()
        }
    }

    override fun handleOnStop() {
        super.handleOnStop()
        // Continue polling in background for MediaSession
        // Don't stop polling - let MediaBackgroundService handle it
    }

    override fun handleOnDestroy() {
        super.handleOnDestroy()
        stopPositionPolling()
        releasePlayer()
    }

    /**
     * Initialize ExoPlayer instance
     */
    private fun initializePlayer() {
        if (player == null) {
            player = ExoPlayer.Builder(context)
                .setHandleAudioBecomingNoisy(true)
                .setWakeMode(Player.WAKE_MODE_LOCAL)
                .build()
                .also { exoPlayer ->
                    exoPlayer.addListener(object : Player.Listener {
                        override fun onPlaybackStateChanged(state: Int) {
                            when (state) {
                                Player.STATE_ENDED -> {
                                    notifyEvent("qaahiroz-track-ended", JSObject())
                                }
                                Player.STATE_READY -> {
                                    val data = JSObject().apply {
                                        put("duration", exoPlayer.duration)
                                    }
                                    notifyEvent("qaahiroz-metadata-loaded", data)
                                }
                                Player.STATE_IDLE -> {
                                    // Track loading or error
                                }
                            }
                        }

                        override fun onPlayerError(error: PlaybackException) {
                            val data = JSObject().apply {
                                put("message", error.message ?: "Playback error")
                                put("errorCode", error.errorCode)
                            }
                            notifyEvent("qaahiroz-error", data)
                        }
                    })
                }
        }
    }

    /**
     * Release ExoPlayer resources
     */
    private fun releasePlayer() {
        player?.release()
        player = null
    }

    /**
     * Start high-frequency position polling (16ms)
     * This enables sub-frame accurate lyric synchronization
     */
    private fun startPositionPolling() {
        if (isPositionPolling) return

        isPositionPolling = true
        positionRunnable = object : Runnable {
            override fun run() {
                player?.let { exoPlayer ->
                    val data = JSObject().apply {
                        put("position", exoPlayer.currentPosition)
                        put("duration", exoPlayer.duration)
                        put("isPlaying", exoPlayer.isPlaying)
                        put("bufferedPosition", exoPlayer.bufferedPosition)
                    }
                    notifyEvent("qaahiroz-position-update", data)
                }
                positionHandler?.postDelayed(this, POSITION_POLL_INTERVAL_MS)
            }
        }
        positionHandler = Handler(Looper.getMainLooper())
        positionHandler?.post(positionRunnable!!)
    }

    /**
     * Stop position polling to save resources
     */
    private fun stopPositionPolling() {
        isPositionPolling = false
        positionHandler?.removeCallbacks(positionRunnable!!)
        positionHandler = null
        positionRunnable = null
    }

    /**
     * Load a track for playback
     */
    @PluginMethod
    fun loadTrack(call: PluginCall) {
        val filePath = call.getString("filePath")
        val title = call.getString("title") ?: "Unknown"
        val artist = call.getString("artist") ?: "Unknown"
        val album = call.getString("album") ?: "Unknown"
        val albumArtUri = call.getString("albumArtUri")

        if (filePath.isNullOrEmpty()) {
            call.reject("File path is required")
            return
        }

        try {
            initializePlayer()

            val mediaItem = MediaItem.Builder()
                .setUri(Uri.parse(filePath))
                .setMediaMetadata(
                    androidx.media3.common.MediaMetadata.Builder()
                        .setTitle(title)
                        .setArtist(artist)
                        .setAlbumTitle(album)
                        .setArtworkUri(albumArtUri?.let { Uri.parse(it) })
                        .build()
                )
                .build()

            player?.setMediaItem(mediaItem)
            player?.prepare()

            // Update MediaSession for lock screen controls
            AudioBackgroundService.updateMediaSession(context, player!!, title, artist, album, albumArtUri)

            call.resolve()
        } catch (e: Exception) {
            call.reject("Failed to load track: ${e.message}")
        }
    }

    /**
     * Start or resume playback
     */
    @PluginMethod
    fun play(call: PluginCall) {
        try {
            player?.play()
            call.resolve()
        } catch (e: Exception) {
            call.reject("Failed to play: ${e.message}")
        }
    }

    /**
     * Pause playback
     */
    @PluginMethod
    fun pause(call: PluginCall) {
        try {
            player?.pause()
            call.resolve()
        } catch (e: Exception) {
            call.reject("Failed to pause: ${e.message}")
        }
    }

    /**
     * Toggle play/pause state
     */
    @PluginMethod
    fun togglePlay(call: PluginCall) {
        try {
            if (player?.isPlaying == true) {
                player?.pause()
            } else {
                player?.play()
            }
            call.resolve()
        } catch (e: Exception) {
            call.reject("Failed to toggle playback: ${e.message}")
        }
    }

    /**
     * Stop playback and reset position
     */
    @PluginMethod
    fun stop(call: PluginCall) {
        try {
            player?.stop()
            player?.seekTo(0)
            call.resolve()
        } catch (e: Exception) {
            call.reject("Failed to stop: ${e.message}")
        }
    }

    /**
     * Seek to specific position in milliseconds
     */
    @PluginMethod
    fun seek(call: PluginCall) {
        val position = call.getLong("position", 0)
        try {
            player?.seekTo(position)
            call.resolve()
        } catch (e: Exception) {
            call.reject("Failed to seek: ${e.message}")
        }
    }

    /**
     * Skip forward by specified seconds
     */
    @PluginMethod
    fun skipForward(call: PluginCall) {
        val seconds = call.getLong("seconds", 10)
        try {
            val currentPosition = player?.currentPosition ?: 0
            val newPosition = currentPosition + (seconds * 1000)
            player?.seekTo(newPosition)
            call.resolve()
        } catch (e: Exception) {
            call.reject("Failed to skip forward: ${e.message}")
        }
    }

    /**
     * Skip backward by specified seconds
     */
    @PluginMethod
    fun skipBackward(call: PluginCall) {
        val seconds = call.getLong("seconds", 10)
        try {
            val currentPosition = player?.currentPosition ?: 0
            val newPosition = maxOf(0, currentPosition - (seconds * 1000))
            player?.seekTo(newPosition)
            call.resolve()
        } catch (e: Exception) {
            call.reject("Failed to skip backward: ${e.message}")
        }
    }

    /**
     * Set playback volume (0.0 to 1.0)
     */
    @PluginMethod
    fun setVolume(call: PluginCall) {
        val volume = call.getFloat("volume", 1.0f).coerceIn(0.0f, 1.0f)
        try {
            player?.volume = volume
            call.resolve()
        } catch (e: Exception) {
            call.reject("Failed to set volume: ${e.message}")
        }
    }

    /**
     * Set playback rate (0.5 to 2.0)
     */
    @PluginMethod
    fun setPlaybackRate(call: PluginCall) {
        val rate = call.getFloat("rate", 1.0f).coerceIn(0.5f, 2.0f)
        try {
            player?.setPlaybackSpeed(rate)
            call.resolve()
        } catch (e: Exception) {
            call.reject("Failed to set playback rate: ${e.message}")
        }
    }

    /**
     * Set equalizer band gain
     */
    @PluginMethod
    fun setEqualizerBand(call: PluginCall) {
        val band = call.getInt("band", 0)
        val gain = call.getFloat("gain", 0.0f)
        // Note: ExoPlayer equalizer implementation would go here
        // This is a placeholder for future implementation
        call.resolve()
    }

    /**
     * Reset all equalizer bands to 0
     */
    @PluginMethod
    fun resetEqualizer(call: PluginCall) {
        // Note: ExoPlayer equalizer implementation would go here
        call.resolve()
    }

    /**
     * Get current playback state
     */
    @PluginMethod
    fun getPlaybackState(call: PluginCall) {
        try {
            val data = JSObject().apply {
                put("isPlaying", player?.isPlaying ?: false)
                put("currentPosition", player?.currentPosition ?: 0)
                put("duration", player?.duration ?: 0)
                put("bufferedPosition", player?.bufferedPosition ?: 0)
            }
            call.resolve(data)
        } catch (e: Exception) {
            call.reject("Failed to get playback state: ${e.message}")
        }
    }

    /**
     * Add track to favorites (stored via DatabasePlugin)
     */
    @PluginMethod
    fun addToFavorites(call: PluginCall) {
        val filePath = call.getString("filePath")
        // Implementation would use DatabasePlugin
        call.resolve()
    }

    /**
     * Remove track from favorites
     */
    @PluginMethod
    fun removeFromFavorites(call: PluginCall) {
        val filePath = call.getString("filePath")
        // Implementation would use DatabasePlugin
        call.resolve()
    }

    /**
     * Get list of favorite tracks
     */
    @PluginMethod
    fun getFavorites(call: PluginCall) {
        // Implementation would use DatabasePlugin
        val favorites = JSArray()
        call.resolve(JSObject().apply {
            put("favorites", favorites)
        })
    }

    /**
     * Notify JavaScript of events
     */
    private fun notifyEvent(eventName: String, data: JSObject) {
        mainHandler.post {
            notifyListeners(eventName, data)
        }
    }
}
