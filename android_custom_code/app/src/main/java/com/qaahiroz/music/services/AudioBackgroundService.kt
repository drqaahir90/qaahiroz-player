package com.qaahiroz.music.services

import android.app.Notification
import android.app.NotificationChannel
import android.app.NotificationManager
import android.app.PendingIntent
import android.app.Service
import android.content.Context
import android.content.Intent
import android.os.Build
import android.os.IBinder
import android.support.v4.media.MediaMetadataCompat
import android.support.v4.media.session.MediaSessionCompat
import android.support.v4.media.session.PlaybackStateCompat
import androidx.core.app.NotificationCompat
import androidx.media3.common.Player
import androidx.media3.exoplayer.ExoPlayer
import com.qaahiroz.music.R

/**
 * Background Audio Service using Media3 MediaSession
 * Ensures audio continues playing when app is in background
 * Provides lock screen controls and media notification
 */
class AudioBackgroundService : Service() {

    companion object {
        const val NOTIFICATION_CHANNEL_ID = "qaahiroz_audio_channel"
        const val NOTIFICATION_ID = 1001
        const val ACTION_PLAY = "com.qaahiroz.music.PLAY"
        const val ACTION_PAUSE = "com.qaahiroz.music.PAUSE"
        const val ACTION_NEXT = "com.qaahiroz.music.NEXT"
        const val ACTION_PREVIOUS = "com.qaahiroz.music.PREVIOUS"
        const val ACTION_STOP = "com.qaahiroz.music.STOP"

        private var mediaSession: MediaSessionCompat? = null
        private var player: ExoPlayer? = null

        /**
         * Update MediaSession with current track info
         * Called from AudioPlayerPlugin
         */
        fun updateMediaSession(
            context: Context,
            exoPlayer: ExoPlayer,
            title: String,
            artist: String,
            album: String,
            albumArtUri: String?
        ) {
            player = exoPlayer
            initializeMediaSession(context, title, artist, album, albumArtUri)
        }

        /**
         * Initialize MediaSession for lock screen and notification controls
         */
        private fun initializeMediaSession(
            context: Context,
            title: String,
            artist: String,
            album: String,
            albumArtUri: String?
        ) {
            // Release existing session
            mediaSession?.release()

            mediaSession = MediaSessionCompat(context, "QAAHIROZ_MediaSession").apply {
                setFlags(
                    MediaSessionCompat.FLAG_HANDLES_MEDIA_BUTTONS or
                    MediaSessionCompat.FLAG_HANDLES_TRANSPORT_CONTROLS
                )

                // Set initial metadata
                setMetadata(MediaMetadataCompat.Builder().apply {
                    putText(MediaMetadataCompat.METADATA_KEY_TITLE, title)
                    putText(MediaMetadataCompat.METADATA_KEY_ARTIST, artist)
                    putText(MediaMetadataCompat.METADATA_KEY_ALBUM, album)
                    // Album art would be loaded here
                }.build())

                // Set playback state
                setPlaybackState(PlaybackStateCompat.Builder().apply {
                    setState(PlaybackStateCompat.STATE_NONE, 0, 1.0f)
                    setActions(
                        PlaybackStateCompat.ACTION_PLAY or
                        PlaybackStateCompat.ACTION_PAUSE or
                        PlaybackStateCompat.ACTION_PLAY_PAUSE or
                        PlaybackStateCompat.ACTION_SKIP_TO_NEXT or
                        PlaybackStateCompat.ACTION_SKIP_TO_PREVIOUS or
                        PlaybackStateCompat.ACTION_SEEK_TO
                    )
                }.build())

                // Set callbacks for media button events
                setCallback(object : MediaSessionCompat.Callback() {
                    override fun onPlay() {
                        player?.play()
                        updateNotification(context, true)
                    }

                    override fun onPause() {
                        player?.pause()
                        updateNotification(context, false)
                    }

                    override fun onSkipToNext() {
                        // Broadcast event to app
                        sendBroadcast(Intent(ACTION_NEXT).setPackage(context.packageName))
                    }

                    override fun onSkipToPrevious() {
                        sendBroadcast(Intent(ACTION_PREVIOUS).setPackage(context.packageName))
                    }

                    override fun onSeekTo(pos: Long) {
                        player?.seekTo(pos)
                    }

                    override fun onStop() {
                        player?.stop()
                        stopForegroundService(context)
                    }
                })

                isActive = true
            }
        }

        /**
         * Update playback state in MediaSession
         */
        fun updatePlaybackState(isPlaying: Boolean, position: Long, speed: Float = 1.0f) {
            mediaSession?.setPlaybackState(
                PlaybackStateCompat.Builder().apply {
                    setState(
                        if (isPlaying) PlaybackStateCompat.STATE_PLAYING else PlaybackStateCompat.STATE_PAUSED,
                        position,
                        speed
                    )
                    setActions(
                        PlaybackStateCompat.ACTION_PLAY or
                        PlaybackStateCompat.ACTION_PAUSE or
                        PlaybackStateCompat.ACTION_PLAY_PAUSE or
                        PlaybackStateCompat.ACTION_SKIP_TO_NEXT or
                        PlaybackStateCompat.ACTION_SKIP_TO_PREVIOUS or
                        PlaybackStateCompat.ACTION_SEEK_TO
                    )
                }.build()
            )
        }

        /**
         * Update track metadata in MediaSession
         */
        fun updateMetadata(title: String, artist: String, album: String) {
            mediaSession?.setMetadata(MediaMetadataCompat.Builder().apply {
                putText(MediaMetadataCompat.METADATA_KEY_TITLE, title)
                putText(MediaMetadataCompat.METADATA_KEY_ARTIST, artist)
                putText(MediaMetadataCompat.METADATA_KEY_ALBUM, album)
                putLong(MediaMetadataCompat.METADATA_KEY_DURATION, player?.duration ?: 0)
            }.build())
        }

        /**
         * Create and show media notification
         */
        private fun updateNotification(context: Context, isPlaying: Boolean) {
            val notification = createNotification(context, isPlaying)
            
            val notificationManager = context.getSystemService(NotificationManager::class.java)
            notificationManager.notify(NOTIFICATION_ID, notification)
        }

        /**
         * Create media notification with playback controls
         */
        private fun createNotification(context: Context, isPlaying: Boolean): Notification {
            // Create notification channel for Android O+
            createNotificationChannel(context)

            // Intent to open app when notification is tapped
            val packageIntent = context.packageManager.getLaunchIntentForPackage(context.packageName)
            val pendingIntent = PendingIntent.getActivity(
                context,
                0,
                packageIntent,
                PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE
            )

            // Action intents
            val playIntent = Intent(ACTION_PLAY).setPackage(context.packageName)
            val playPendingIntent = PendingIntent.getBroadcast(
                context, 1, playIntent,
                PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE
            )

            val pauseIntent = Intent(ACTION_PAUSE).setPackage(context.packageName)
            val pausePendingIntent = PendingIntent.getBroadcast(
                context, 2, pauseIntent,
                PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE
            )

            val nextIntent = Intent(ACTION_NEXT).setPackage(context.packageName)
            val nextPendingIntent = PendingIntent.getBroadcast(
                context, 3, nextIntent,
                PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE
            )

            val previousIntent = Intent(ACTION_PREVIOUS).setPackage(context.packageName)
            val previousPendingIntent = PendingIntent.getBroadcast(
                context, 4, previousIntent,
                PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE
            )

            val stopIntent = Intent(ACTION_STOP).setPackage(context.packageName)
            val stopPendingIntent = PendingIntent.getBroadcast(
                context, 5, stopIntent,
                PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE
            )

            // Build notification
            return NotificationCompat.Builder(context, NOTIFICATION_CHANNEL_ID)
                .setContentTitle("QAAHIROZ Music")
                .setContentText("Now Playing")
                .setSmallIcon(R.drawable.ic_notification)
                .setContentIntent(pendingIntent)
                .setOngoing(true)
                .setPriority(NotificationCompat.PRIORITY_LOW)
                .setVisibility(NotificationCompat.VISIBILITY_PUBLIC)
                .addAction(
                    android.R.drawable.ic_media_previous,
                    "Previous",
                    previousPendingIntent
                )
                .addAction(
                    if (isPlaying) android.R.drawable.ic_media_pause else android.R.drawable.ic_media_play,
                    if (isPlaying) "Pause" else "Play",
                    if (isPlaying) pausePendingIntent else playPendingIntent
                )
                .addAction(
                    android.R.drawable.ic_media_next,
                    "Next",
                    nextPendingIntent
                )
                .addAction(
                    android.R.drawable.ic_menu_close_clear_cancel,
                    "Stop",
                    stopPendingIntent
                )
                .setStyle(androidx.media.app.NotificationCompat.MediaStyle()
                    .setMediaSession(mediaSession?.sessionToken)
                    .setShowActionsInCompactView(0, 1, 2))
                .build()
        }

        /**
         * Create notification channel for Android O+
         */
        private fun createNotificationChannel(context: Context) {
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
                val channel = NotificationChannel(
                    NOTIFICATION_CHANNEL_ID,
                    "Music Playback",
                    NotificationManager.IMPORTANCE_LOW
                ).apply {
                    description = "Controls for music playback"
                    setShowBadge(false)
                    enableVibration(false)
                    enableLights(false)
                }

                val notificationManager = context.getSystemService(NotificationManager::class.java)
                notificationManager.createNotificationChannel(channel)
            }
        }

        /**
         * Stop foreground service and remove notification
         */
        private fun stopForegroundService(context: Context) {
            val service = context as? Service
            service?.stopForeground(Service.STOP_FOREGROUND_REMOVE)
            service?.stopSelf()
        }

        /**
         * Clean up MediaSession resources
         */
        fun releaseMediaSession() {
            mediaSession?.release()
            mediaSession = null
        }
    }

    override fun onCreate() {
        super.onCreate()
        AudioBackgroundService.createNotificationChannel(this)
    }

    override fun onStartCommand(intent: Intent?, flags: Int, startId: Int): Int {
        // Handle action intents from notification
        when (intent?.action) {
            ACTION_PLAY -> player?.play()
            ACTION_PAUSE -> player?.pause()
            ACTION_NEXT -> sendBroadcast(Intent(ACTION_NEXT).setPackage(packageName))
            ACTION_PREVIOUS -> sendBroadcast(Intent(ACTION_PREVIOUS).setPackage(packageName))
            ACTION_STOP -> {
                player?.stop()
                AudioBackgroundService.stopForegroundService(this)
            }
        }

        return START_STICKY
    }

    override fun onBind(intent: Intent?): IBinder? {
        return null
    }

    override fun onDestroy() {
        super.onDestroy()
        AudioBackgroundService.releaseMediaSession()
    }
}
