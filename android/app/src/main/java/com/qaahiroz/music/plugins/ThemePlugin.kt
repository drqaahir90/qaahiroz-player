package com.qaahiroz.music.plugins

import android.graphics.Bitmap
import android.graphics.BitmapFactory
import android.net.Uri
import androidx.core.graphics.drawable.toBitmap
import androidx.palette.graphics.Palette
import com.getcapacitor.JSObject
import com.getcapacitor.Plugin
import com.getcapacitor.PluginCall
import com.getcapacitor.PluginMethod
import com.getcapacitor.annotation.CapacitorPlugin
import java.io.File
import java.net.URL

/**
 * Capacitor Plugin for Dynamic Theming
 * Uses Android Palette API to extract colors from album art
 * Generates Material You color scheme
 */
@CapacitorPlugin(name = "ThemePlugin")
class ThemePlugin : Plugin() {

    /**
     * Extract colors from album art image
     * Returns Material You color palette
     */
    @PluginMethod
    fun extractColors(call: PluginCall) {
        val imageUrl = call.getString("imageUrl")
        val quality = call.getString("quality") ?: "normal"

        if (imageUrl.isNullOrEmpty()) {
            call.reject("Image URL is required")
            return
        }

        try {
            val bitmap = loadBitmap(imageUrl)
            if (bitmap == null) {
                call.reject("Failed to load image")
                return
            }

            // Generate palette with appropriate sample size based on quality
            val sampleSize = when (quality) {
                "low" -> 16
                "high" -> 2
                else -> 4 // normal
            }

            val scaledBitmap = Bitmap.createScaledBitmap(
                bitmap,
                bitmap.width / sampleSize,
                bitmap.height / sampleSize,
                true
            )

            val palette = Palette.from(scaledBitmap)
                .maximumColorCount(16)
                .generate()

            scaledBitmap.recycle()
            bitmap.recycle()

            // Extract colors from palette
            val colors = generateMaterialColors(palette)
            call.resolve(colors)

        } catch (e: Exception) {
            call.reject("Failed to extract colors: ${e.message}")
        }
    }

    /**
     * Apply theme colors to the app
     * Updates CSS variables via JavaScript bridge
     */
    @PluginMethod
    fun applyTheme(call: PluginCall) {
        val colors = call.getObject("colors")
        // Colors are applied automatically in extractColors
        // This method is for manual theme application if needed
        call.resolve()
    }

    /**
     * Get system theme preference (light/dark)
     */
    @PluginMethod
    fun getSystemTheme(call: PluginCall) {
        try {
            val isDarkMode = context.resources.configuration.uiMode and
                    android.content.res.Configuration.UI_MODE_NIGHT_MASK ==
                    android.content.res.Configuration.UI_MODE_NIGHT_YES

            val result = JSObject().apply {
                put("theme", if (isDarkMode) "dark" else "light")
            }
            call.resolve(result)
        } catch (e: Exception) {
            call.reject("Failed to get system theme: ${e.message}")
        }
    }

    /**
     * Check if dark mode is supported on the device
     */
    @PluginMethod
    fun isDarkModeSupported(call: PluginCall) {
        val isSupported = android.os.Build.VERSION.SDK_INT >= android.os.Build.VERSION_CODES.Q
        val result = JSObject().apply {
            put("supported", isSupported)
        }
        call.resolve(result)
    }

    /**
     * Load bitmap from URL or file path
     */
    private fun loadBitmap(imageUrl: String): Bitmap? {
        return try {
            when {
                // Load from file path
                imageUrl.startsWith("/") -> {
                    BitmapFactory.decodeFile(imageUrl)
                }
                // Load from content URI
                imageUrl.startsWith("content://") -> {
                    val uri = Uri.parse(imageUrl)
                    context.contentResolver.openInputStream(uri)?.use {
                        BitmapFactory.decodeStream(it)
                    }
                }
                // Load from web URL
                imageUrl.startsWith("http://") || imageUrl.startsWith("https://") -> {
                    val url = URL(imageUrl)
                    val connection = url.openConnection()
                    connection.doInput = true
                    connection.connect()
                    BitmapFactory.decodeStream(connection.getInputStream())
                }
                else -> null
            }
        } catch (e: Exception) {
            e.printStackTrace()
            null
        }
    }

    /**
     * Generate Material You color palette from extracted colors
     */
    private fun generateMaterialColors(palette: Palette): JSObject {
        // Extract dominant colors from palette
        val dominantSwatch = palette.dominantSwatch
        val vibrantSwatch = palette.vibrantSwatch
        val darkVibrantSwatch = palette.darkVibrantSwatch
        val mutedSwatch = palette.mutedSwatch
        val darkMutedSwatch = palette.darkMutedSwatch
        val lightVibrantSwatch = palette.lightVibrantSwatch

        // Convert RGB to hex
        fun rgbToHex(rgb: Int): String {
            return String.format("#%06X", (0xFFFFFF and rgb))
        }

        // Calculate contrast color (black or white)
        fun getContrastColor(rgb: Int): String {
            val r = (rgb shr 16) and 0xFF
            val g = (rgb shr 8) and 0xFF
            val b = rgb and 0xFF
            val luminance = (0.299 * r + 0.587 * g + 0.114 * b) / 255
            return if (luminance > 0.5) "#000000" else "#FFFFFF"
        }

        // Extract primary color (from dominant or vibrant)
        val primaryRgb = vibrantSwatch?.rgb ?: dominantSwatch?.rgb ?: 0x8B5CF6
        val primary = rgbToHex(primaryRgb)
        val onPrimary = getContrastColor(primaryRgb)

        // Generate primary variant (darker)
        val primaryVariant = darkenColor(primaryRgb, 0.15f)

        // Extract secondary color (from light vibrant or muted)
        val secondaryRgb = lightVibrantSwatch?.rgb ?: mutedSwatch?.rgb ?: 0x06B6D4
        val secondary = rgbToHex(secondaryRgb)
        val onSecondary = getContrastColor(secondaryRgb)

        // Background and surface colors (dark theme by default)
        val background = "#0F0F1A"
        val surface = "#1A1A2E"
        val surfaceVariant = "#252542"
        val onBackground = "#FFFFFF"
        val onSurface = "#FFFFFF"
        val onSurfaceVariant = "#E0E0E0"

        // Generate tertiary from complementary hue
        val tertiaryRgb = complementColor(primaryRgb)
        val tertiary = rgbToHex(tertiaryRgb)
        val tertiaryVariant = darkenColor(tertiaryRgb, 0.1f)

        // Error colors
        val error = "#EF4444"
        val errorVariant = "#DC2626"
        val onError = "#FFFFFF"
        val onErrorVariant = "#FEF2F2"

        return JSObject().apply {
            put("primary", primary)
            put("primaryVariant", primaryVariant)
            put("secondary", secondary)
            put("background", background)
            put("surface", surface)
            put("surfaceVariant", surfaceVariant)
            put("onPrimary", onPrimary)
            put("onSecondary", onSecondary)
            put("onBackground", onBackground)
            put("onSurface", onSurface)
            put("onSurfaceVariant", onSurfaceVariant)
            put("tertiary", tertiary)
            put("tertiaryVariant", tertiaryVariant)
            put("error", error)
            put("errorVariant", errorVariant)
            put("onError", onError)
            put("onErrorVariant", onErrorVariant)
        }
    }

    /**
     * Darken a color by specified factor
     */
    private fun darkenColor(rgb: Int, factor: Float): String {
        val r = ((rgb shr 16) and 0xFF) * (1 - factor)
        val g = ((rgb shr 8) and 0xFF) * (1 - factor)
        val b = (rgb and 0xFF) * (1 - factor)
        return String.format("#%02X%02X%02X", r.toInt(), g.toInt(), b.toInt())
    }

    /**
     * Get complementary color (180 degrees on color wheel)
     */
    private fun complementColor(rgb: Int): Int {
        val r = (rgb shr 16) and 0xFF
        val g = (rgb shr 8) and 0xFF
        val b = rgb and 0xFF

        // Convert to HSV, rotate hue by 180, convert back
        val hsv = FloatArray(3)
        android.graphics.Color.colorToHSV(rgb, hsv)
        hsv[0] = (hsv[0] + 180) % 360

        return android.graphics.Color.HSVToColor(hsv)
    }
}
