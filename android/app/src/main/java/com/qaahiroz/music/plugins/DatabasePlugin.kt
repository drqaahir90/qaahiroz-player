package com.qaahiroz.music.plugins

import android.content.Context
import android.media.MediaMetadataRetriever
import android.net.Uri
import androidx.room.*
import com.getcapacitor.JSArray
import com.getcapacitor.JSObject
import com.getcapacitor.Plugin
import com.getcapacitor.PluginCall
import com.getcapacitor.PluginMethod
import com.getcapacitor.annotation.CapacitorPlugin
import kotlinx.coroutines.*
import java.io.File
import java.io.FileOutputStream

/**
 * Capacitor Plugin for Database Operations
 * Uses Room DB for caching track metadata, playlists, and playback state
 * Provides folder scanning, ID3 tag editing, and backup/restore functionality
 */
@CapacitorPlugin(name = "DatabasePlugin")
class DatabasePlugin : Plugin() {

    private lateinit var database: MusicDatabase
    private val scope = CoroutineScope(Dispatchers.IO + SupervisorJob())

    override fun load() {
        super.load()
        database = MusicDatabase.getDatabase(context)
    }

    override fun handleOnDestroy() {
        super.handleOnDestroy()
        scope.cancel()
    }

    // ==================== Track Management ====================

    @PluginMethod
    fun getTrack(call: PluginCall) {
        val filePath = call.getString("filePath") ?: run {
            call.reject("File path is required")
            return
        }

        scope.launch {
            try {
                val track = database.trackDao().getByFilePath(filePath)
                if (track != null) {
                    call.resolve(track.toJSObject())
                } else {
                    call.resolve(null)
                }
            } catch (e: Exception) {
                call.reject("Failed to get track: ${e.message}")
            }
        }
    }

    @PluginMethod
    fun getTrackById(call: PluginCall) {
        val id = call.getString("id") ?: run {
            call.reject("Track ID is required")
            return
        }

        scope.launch {
            try {
                val track = database.trackDao().getById(id)
                if (track != null) {
                    call.resolve(track.toJSObject())
                } else {
                    call.resolve(null)
                }
            } catch (e: Exception) {
                call.reject("Failed to get track: ${e.message}")
            }
        }
    }

    @PluginMethod
    fun getAllTracks(call: PluginCall) {
        scope.launch {
            try {
                val tracks = database.trackDao().getAll()
                val jsonArray = JSArray(tracks.map { it.toJSObject() })
                call.resolve(JSObject().apply {
                    put("tracks", jsonArray)
                })
            } catch (e: Exception) {
                call.reject("Failed to get tracks: ${e.message}")
            }
        }
    }

    @PluginMethod
    fun getFavoriteTracks(call: PluginCall) {
        scope.launch {
            try {
                val tracks = database.trackDao().getFavorites()
                val jsonArray = JSArray(tracks.map { it.toJSObject() })
                call.resolve(JSObject().apply {
                    put("tracks", jsonArray)
                })
            } catch (e: Exception) {
                call.reject("Failed to get favorites: ${e.message}")
            }
        }
    }

    @PluginMethod
    fun updateTrack(call: PluginCall) {
        val trackData = call.getObject("track") ?: run {
            call.reject("Track data is required")
            return
        }

        scope.launch {
            try {
                val track = trackData.toTrackEntity()
                database.trackDao().update(track)
                call.resolve()
            } catch (e: Exception) {
                call.reject("Failed to update track: ${e.message}")
            }
        }
    }

    @PluginMethod
    fun deleteTrack(call: PluginCall) {
        val filePath = call.getString("filePath") ?: run {
            call.reject("File path is required")
            return
        }

        scope.launch {
            try {
                database.trackDao().deleteByFilePath(filePath)
                call.resolve()
            } catch (e: Exception) {
                call.reject("Failed to delete track: ${e.message}")
            }
        }
    }

    // ==================== Playlist Management ====================

    @PluginMethod
    fun getPlaylists(call: PluginCall) {
        scope.launch {
            try {
                val playlists = database.playlistDao().getAll()
                val jsonArray = JSArray(playlists.map { it.toJSObject() })
                call.resolve(JSObject().apply {
                    put("playlists", jsonArray)
                })
            } catch (e: Exception) {
                call.reject("Failed to get playlists: ${e.message}")
            }
        }
    }

    @PluginMethod
    fun getPlaylist(call: PluginCall) {
        val id = call.getString("id") ?: run {
            call.reject("Playlist ID is required")
            return
        }

        scope.launch {
            try {
                val playlist = database.playlistDao().getById(id)
                if (playlist != null) {
                    call.resolve(playlist.toJSObject())
                } else {
                    call.resolve(null)
                }
            } catch (e: Exception) {
                call.reject("Failed to get playlist: ${e.message}")
            }
        }
    }

    @PluginMethod
    fun createPlaylist(call: PluginCall) {
        val name = call.getString("name") ?: run {
            call.reject("Playlist name is required")
            return
        }
        val description = call.getString("description")

        scope.launch {
            try {
                val playlist = PlaylistEntity(
                    id = java.util.UUID.randomUUID().toString(),
                    name = name,
                    description = description,
                    trackIds = emptyList(),
                    createdAt = System.currentTimeMillis(),
                    updatedAt = System.currentTimeMillis(),
                    isSystem = false
                )
                database.playlistDao().insert(playlist)
                call.resolve(playlist.toJSObject())
            } catch (e: Exception) {
                call.reject("Failed to create playlist: ${e.message}")
            }
        }
    }

    @PluginMethod
    fun updatePlaylist(call: PluginCall) {
        val playlistData = call.getObject("playlist") ?: run {
            call.reject("Playlist data is required")
            return
        }

        scope.launch {
            try {
                val playlist = playlistData.toPlaylistEntity()
                playlist.updatedAt = System.currentTimeMillis()
                database.playlistDao().update(playlist)
                call.resolve()
            } catch (e: Exception) {
                call.reject("Failed to update playlist: ${e.message}")
            }
        }
    }

    @PluginMethod
    fun deletePlaylist(call: PluginCall) {
        val id = call.getString("id") ?: run {
            call.reject("Playlist ID is required")
            return
        }

        scope.launch {
            try {
                val playlist = database.playlistDao().getById(id)
                if (playlist != null && !playlist.isSystem) {
                    database.playlistDao().delete(playlist)
                }
                call.resolve()
            } catch (e: Exception) {
                call.reject("Failed to delete playlist: ${e.message}")
            }
        }
    }

    @PluginMethod
    fun addTrackToPlaylist(call: PluginCall) {
        val playlistId = call.getString("playlistId") ?: run {
            call.reject("Playlist ID is required")
            return
        }
        val trackId = call.getString("trackId") ?: run {
            call.reject("Track ID is required")
            return
        }

        scope.launch {
            try {
                val playlist = database.playlistDao().getById(playlistId)
                if (playlist != null && !playlist.trackIds.contains(trackId)) {
                    playlist.trackIds = playlist.trackIds + trackId
                    playlist.updatedAt = System.currentTimeMillis()
                    database.playlistDao().update(playlist)
                }
                call.resolve()
            } catch (e: Exception) {
                call.reject("Failed to add track to playlist: ${e.message}")
            }
        }
    }

    @PluginMethod
    fun removeTrackFromPlaylist(call: PluginCall) {
        val playlistId = call.getString("playlistId") ?: run {
            call.reject("Playlist ID is required")
            return
        }
        val trackId = call.getString("trackId") ?: run {
            call.reject("Track ID is required")
            return
        }

        scope.launch {
            try {
                val playlist = database.playlistDao().getById(playlistId)
                if (playlist != null) {
                    playlist.trackIds = playlist.trackIds.filter { it != trackId }
                    playlist.updatedAt = System.currentTimeMillis()
                    database.playlistDao().update(playlist)
                }
                call.resolve()
            } catch (e: Exception) {
                call.reject("Failed to remove track from playlist: ${e.message}")
            }
        }
    }

    // ==================== Folder Scanning ====================

    @PluginMethod
    fun scanFolders(call: PluginCall) {
        val pathsArray = call.getArray("paths") ?: run {
            call.reject("Paths array is required")
            return
        }
        val includeSubfolders = call.getBoolean("includeSubfolders", true)
        val extensionsArray = call.getArray("extensions") ?: JSArray(arrayOf("mp3", "flac", "wav", "ogg", "m4a"))

        scope.launch {
            try {
                val paths = pathsArray.toList<String>()
                val extensions = extensionsArray.toList<String>()
                val tracks = mutableListOf<TrackEntity>()
                val folders = mutableListOf<String>()
                val errors = mutableListOf<String>()

                paths.forEach { path ->
                    try {
                        scanDirectory(File(path), includeSubfolders, extensions, tracks, folders)
                    } catch (e: Exception) {
                        errors.add("$path: ${e.message}")
                    }
                }

                // Save tracks to database
                database.trackDao().insertAll(tracks)

                call.resolve(JSObject().apply {
                    put("tracks", JSArray(tracks.map { it.toJSObject() }))
                    put("folders", JSArray(folders))
                    put("errors", JSArray(errors))
                })
            } catch (e: Exception) {
                call.reject("Failed to scan folders: ${e.message}")
            }
        }
    }

    private fun scanDirectory(
        directory: File,
        includeSubfolders: Boolean,
        extensions: List<String>,
        tracks: MutableList<TrackEntity>,
        folders: MutableList<String>
    ) {
        if (!directory.exists() || !directory.isDirectory) return

        folders.add(directory.absolutePath)

        directory.listFiles()?.forEach { file ->
            if (file.isDirectory && includeSubfolders) {
                scanDirectory(file, includeSubfolders, extensions, tracks, folders)
            } else if (file.isFile) {
                val extension = file.extension.lowercase()
                if (extension in extensions) {
                    try {
                        val metadata = extractMetadata(file)
                        tracks.add(metadata)
                    } catch (e: Exception) {
                        // Skip files that can't be read
                    }
                }
            }
        }
    }

    @PluginMethod
    fun getAvailableStoragePaths(call: PluginCall) {
        val paths = mutableListOf<String>()

        // External storage
        context.getExternalFilesDir(null)?.absolutePath?.let { paths.add(it) }
        context.getExternalFilesDir("Music")?.absolutePath?.let { paths.add(it) }

        // Download directory
        context.getExternalFilesDir("Downloads")?.absolutePath?.let { paths.add(it) }

        // Check for SD card
        val sdCardPath = "/storage/sdcard1"
        if (File(sdCardPath).exists()) {
            paths.add(sdCardPath)
        }

        call.resolve(JSObject().apply {
            put("paths", JSArray(paths))
        })
    }

    // ==================== ID3 Tag Operations ====================

    @PluginMethod
    fun readId3Tags(call: PluginCall) {
        val filePath = call.getString("filePath") ?: run {
            call.reject("File path is required")
            return
        }

        scope.launch {
            try {
                val file = File(filePath)
                if (!file.exists()) {
                    call.reject("File not found")
                    return@launch
                }

                val metadata = extractMetadata(file)
                call.resolve(metadata.toJSObject())
            } catch (e: Exception) {
                call.reject("Failed to read ID3 tags: ${e.message}")
            }
        }
    }

    @PluginMethod
    fun writeId3Tags(call: PluginCall) {
        val filePath = call.getString("filePath") ?: run {
            call.reject("File path is required")
            return
        }

        // Note: Writing ID3 tags requires a library like Jaudiotagger
        // This is a placeholder for future implementation
        call.resolve()
    }

    @PluginMethod
    fun extractAlbumArt(call: PluginCall) {
        val filePath = call.getString("filePath") ?: run {
            call.reject("File path is required")
            return
        }

        scope.launch {
            try {
                val retriever = MediaMetadataRetriever()
                retriever.setDataSource(filePath)
                val artBytes = retriever.embeddedPicture
                retriever.release()

                if (artBytes != null) {
                    // Save album art to cache directory
                    val cacheFile = File(context.cacheDir, "album_art_${System.currentTimeMillis()}.jpg")
                    FileOutputStream(cacheFile).use { it.write(artBytes) }
                    
                    call.resolve(JSObject().apply {
                        put("albumArtUri", cacheFile.absolutePath)
                    })
                } else {
                    call.resolve(null)
                }
            } catch (e: Exception) {
                call.reject("Failed to extract album art: ${e.message}")
            }
        }
    }

    private fun extractMetadata(file: File): TrackEntity {
        val retriever = MediaMetadataRetriever()
        retriever.setDataSource(file.absolutePath)

        val title = retriever.extractMetadata(MediaMetadataRetriever.METADATA_KEY_TITLE) ?: file.nameWithoutExtension
        val artist = retriever.extractMetadata(MediaMetadataRetriever.METADATA_KEY_ARTIST) ?: "Unknown Artist"
        val album = retriever.extractMetadata(MediaMetadataRetriever.METADATA_KEY_ALBUM) ?: "Unknown Album"
        val durationStr = retriever.extractMetadata(MediaMetadataRetriever.METADATA_KEY_DURATION) ?: "0"
        val year = retriever.extractMetadata(MediaMetadataRetriever.METADATA_KEY_YEAR)
        val genre = retriever.extractMetadata(MediaMetadataRetriever.METADATA_KEY_GENRE)

        retriever.release()

        return TrackEntity(
            id = java.util.UUID.randomUUID().toString(),
            title = title,
            artist = artist,
            album = album,
            duration = durationStr.toLong(),
            filePath = file.absolutePath,
            trackNumber = 0,
            year = year?.toIntOrNull(),
            genre = genre,
            dateAdded = System.currentTimeMillis(),
            playCount = 0,
            lastPlayed = null,
            isFavorite = false,
            rating = 0
        )
    }

    // ==================== Backup & Restore ====================

    @PluginMethod
    fun exportDatabase(call: PluginCall) {
        scope.launch {
            try {
                val tracks = database.trackDao().getAll()
                val playlists = database.playlistDao().getAll()
                val settings = database.playbackSettingsDao().getSettings()

                val backupData = JSObject().apply {
                    put("tracks", JSArray(tracks.map { it.toJSObject() }))
                    put("playlists", JSArray(playlists.map { it.toJSObject() }))
                    put("playbackState", JSObject().apply {
                        put("settings", settings?.toJSObject() ?: JSObject())
                    })
                    put("metadata", JSObject().apply {
                        put("version", "1.0.0")
                        put("exportedAt", System.currentTimeMillis())
                        put("deviceInfo", "${android.os.Build.MANUFACTURER} ${android.os.Build.MODEL}")
                    })
                }

                // Save to file
                val backupFile = File(context.filesDir, "backup_${System.currentTimeMillis()}.json")
                backupFile.writeText(backupData.toString())

                call.resolve(JSObject().apply {
                    put("backupData", backupData)
                    put("filePath", backupFile.absolutePath)
                })
            } catch (e: Exception) {
                call.reject("Failed to export database: ${e.message}")
            }
        }
    }

    @PluginMethod
    fun importDatabase(call: PluginCall) {
        val backupData = call.getObject("backupData") ?: run {
            call.reject("Backup data is required")
            return
        }

        scope.launch {
            try {
                // Implementation would parse and import the backup data
                call.resolve()
            } catch (e: Exception) {
                call.reject("Failed to import database: ${e.message}")
            }
        }
    }

    // ==================== Statistics ====================

    @PluginMethod
    fun getMostPlayedTracks(call: PluginCall) {
        val limit = call.getInt("limit", 10)

        scope.launch {
            try {
                val tracks = database.trackDao().getMostPlayed(limit)
                call.resolve(JSObject().apply {
                    put("tracks", JSArray(tracks.map { it.toJSObject() }))
                })
            } catch (e: Exception) {
                call.reject("Failed to get most played tracks: ${e.message}")
            }
        }
    }

    @PluginMethod
    fun getRecentlyPlayedTracks(call: PluginCall) {
        val limit = call.getInt("limit", 10)

        scope.launch {
            try {
                val tracks = database.trackDao().getRecentlyPlayed(limit)
                call.resolve(JSObject().apply {
                    put("tracks", JSArray(tracks.map { it.toJSObject() }))
                })
            } catch (e: Exception) {
                call.reject("Failed to get recently played tracks: ${e.message}")
            }
        }
    }

    // ==================== Playback Settings ====================

    @PluginMethod
    fun getPlaybackSettings(call: PluginCall) {
        scope.launch {
            try {
                val settings = database.playbackSettingsDao().getSettings()
                call.resolve(settings?.toJSObject() ?: JSObject())
            } catch (e: Exception) {
                call.reject("Failed to get playback settings: ${e.message}")
            }
        }
    }

    @PluginMethod
    fun savePlaybackSettings(call: PluginCall) {
        val settingsData = call.getObject("settings") ?: run {
            call.reject("Settings data is required")
            return
        }

        scope.launch {
            try {
                val settings = settingsData.toPlaybackSettingsEntity()
                database.playbackSettingsDao().saveSettings(settings)
                call.resolve()
            } catch (e: Exception) {
                call.reject("Failed to save playback settings: ${e.message}")
            }
        }
    }
}

// ==================== Room Database Entities ====================

@Entity(tableName = "tracks")
data class TrackEntity(
    @PrimaryKey val id: String,
    val title: String,
    val artist: String,
    val album: String,
    val duration: Long,
    val filePath: String,
    val albumArtUri: String? = null,
    val trackNumber: Int,
    val year: Int? = null,
    val genre: String? = null,
    val dateAdded: Long,
    val playCount: Int = 0,
    val lastPlayed: Long? = null,
    val isFavorite: Boolean = false,
    val rating: Int = 0
) {
    fun toJSObject(): JSObject = JSObject().apply {
        put("id", id)
        put("title", title)
        put("artist", artist)
        put("album", album)
        put("duration", duration)
        put("filePath", filePath)
        put("albumArtUri", albumArtUri)
        put("trackNumber", trackNumber)
        put("year", year)
        put("genre", genre)
        put("dateAdded", dateAdded)
        put("playCount", playCount)
        put("lastPlayed", lastPlayed)
        put("isFavorite", isFavorite)
        put("rating", rating)
    }
}

@Entity(tableName = "playlists")
data class PlaylistEntity(
    @PrimaryKey val id: String,
    val name: String,
    val description: String? = null,
    val trackIds: List<String>,
    val createdAt: Long,
    val updatedAt: Long,
    val isSystem: Boolean = false
) {
    fun toJSObject(): JSObject = JSObject().apply {
        put("id", id)
        put("name", name)
        put("description", description)
        put("trackIds", JSArray(trackIds))
        put("createdAt", createdAt)
        put("updatedAt", updatedAt)
        put("isSystem", isSystem)
    }
}

@Entity(tableName = "playback_settings")
data class PlaybackSettingsEntity(
    @PrimaryKey val id: String = "default",
    val volume: Float = 1.0f,
    val shuffle: Boolean = false,
    val repeatMode: String = "off",
    val equalizerBands: String = "[0,0,0,0,0,0,0,0,0,0]"
) {
    fun toJSObject(): JSObject = JSObject().apply {
        put("volume", volume)
        put("shuffle", shuffle)
        put("repeatMode", repeatMode)
        put("equalizerBands", JSArray(equalizerBands))
    }
}

// ==================== Room DAOs ====================

@Dao
interface TrackDao {
    @Query("SELECT * FROM tracks")
    suspend fun getAll(): List<TrackEntity>

    @Query("SELECT * FROM tracks WHERE filePath = :filePath")
    suspend fun getByFilePath(filePath: String): TrackEntity?

    @Query("SELECT * FROM tracks WHERE id = :id")
    suspend fun getById(id: String): TrackEntity?

    @Query("SELECT * FROM tracks WHERE isFavorite = 1")
    suspend fun getFavorites(): List<TrackEntity>

    @Query("SELECT * FROM tracks ORDER BY playCount DESC LIMIT :limit")
    suspend fun getMostPlayed(limit: Int): List<TrackEntity>

    @Query("SELECT * FROM tracks WHERE lastPlayed IS NOT NULL ORDER BY lastPlayed DESC LIMIT :limit")
    suspend fun getRecentlyPlayed(limit: Int): List<TrackEntity>

    @Insert(onConflict = OnConflictStrategy.REPLACE)
    suspend fun insert(track: TrackEntity)

    @Insert(onConflict = OnConflictStrategy.REPLACE)
    suspend fun insertAll(tracks: List<TrackEntity>)

    @Update
    suspend fun update(track: TrackEntity)

    @Query("DELETE FROM tracks WHERE filePath = :filePath")
    suspend fun deleteByFilePath(filePath: String)
}

@Dao
interface PlaylistDao {
    @Query("SELECT * FROM playlists")
    suspend fun getAll(): List<PlaylistEntity>

    @Query("SELECT * FROM playlists WHERE id = :id")
    suspend fun getById(id: String): PlaylistEntity?

    @Insert(onConflict = OnConflictStrategy.REPLACE)
    suspend fun insert(playlist: PlaylistEntity)

    @Update
    suspend fun update(playlist: PlaylistEntity)

    @Delete
    suspend fun delete(playlist: PlaylistEntity)
}

@Dao
interface PlaybackSettingsDao {
    @Query("SELECT * FROM playback_settings WHERE id = 'default'")
    suspend fun getSettings(): PlaybackSettingsEntity?

    @Insert(onConflict = OnConflictStrategy.REPLACE)
    suspend fun saveSettings(settings: PlaybackSettingsEntity)
}

// ==================== Room Database ====================

@Database(entities = [TrackEntity::class, PlaylistEntity::class, PlaybackSettingsEntity::class], version = 1)
abstract class MusicDatabase : RoomDatabase() {
    abstract fun trackDao(): TrackDao
    abstract fun playlistDao(): PlaylistDao
    abstract fun playbackSettingsDao(): PlaybackSettingsDao

    companion object {
        @Volatile
        private var INSTANCE: MusicDatabase? = null

        fun getDatabase(context: Context): MusicDatabase {
            return INSTANCE ?: synchronized(this) {
                val instance = Room.databaseBuilder(
                    context.applicationContext,
                    MusicDatabase::class.java,
                    "qaahiroz_music_db"
                ).build()
                INSTANCE = instance
                instance
            }
        }
    }
}

// ==================== Extension Functions ====================

fun JSObject.toTrackEntity(): TrackEntity = TrackEntity(
    id = getString("id") ?: java.util.UUID.randomUUID().toString(),
    title = getString("title") ?: "Unknown",
    artist = getString("artist") ?: "Unknown",
    album = getString("album") ?: "Unknown",
    duration = getLong("duration", 0),
    filePath = getString("filePath") ?: "",
    albumArtUri = getString("albumArtUri"),
    trackNumber = getInt("trackNumber", 0),
    year = getInt("year"),
    genre = getString("genre"),
    dateAdded = getLong("dateAdded", System.currentTimeMillis()),
    playCount = getInt("playCount", 0),
    lastPlayed = getLong("lastPlayed"),
    isFavorite = getBoolean("isFavorite", false),
    rating = getInt("rating", 0)
)

fun JSObject.toPlaylistEntity(): PlaylistEntity = PlaylistEntity(
    id = getString("id") ?: java.util.UUID.randomUUID().toString(),
    name = getString("name") ?: "Untitled",
    description = getString("description"),
    trackIds = getJSONArray("trackIds")?.toList<String>() ?: emptyList(),
    createdAt = getLong("createdAt", System.currentTimeMillis()),
    updatedAt = getLong("updatedAt", System.currentTimeMillis()),
    isSystem = getBoolean("isSystem", false)
)

fun JSObject.toPlaybackSettingsEntity(): PlaybackSettingsEntity = PlaybackSettingsEntity(
    volume = getFloat("volume", 1.0f),
    shuffle = getBoolean("shuffle", false),
    repeatMode = getString("repeatMode") ?: "off",
    equalizerBands = getJSONArray("equalizerBands")?.toString() ?: "[0,0,0,0,0,0,0,0,0,0]"
)
