plugins {
    id("com.android.application")
    id("org.jetbrains.kotlin.android")
}

android {
    namespace = "dev.jennifer.breathdragon"
    compileSdk = 36
    defaultConfig {
        applicationId = "dev.jennifer.breathdragon"
        minSdk = 28
        targetSdk = 36
        versionCode = 1
        versionName = "1.0"
        ndk { abiFilters += listOf("arm64-v8a") } // phones; keeps the APK small
        // Personal builds only: CI can bake the owner's key in from a repository secret, so the
        // phone never asks for it. Public builds leave it empty and the app asks once.
        val key = (System.getenv("PRESAGE_API_KEY") ?: "").filter { it.isLetterOrDigit() || it == '-' || it == '_' || it == '.' }
        buildConfigField("String", "PRESAGE_KEY", "\"$key\"")
    }
    buildFeatures { buildConfig = true }
    buildTypes {
        release {
            isMinifyEnabled = false
            // sideloaded build: signed with the debug key so it installs straight from GitHub
            signingConfig = signingConfigs.getByName("debug")
        }
    }
    compileOptions {
        sourceCompatibility = JavaVersion.VERSION_17
        targetCompatibility = JavaVersion.VERSION_17
    }
}

kotlin { compilerOptions { jvmTarget.set(org.jetbrains.kotlin.gradle.dsl.JvmTarget.JVM_17) } }

dependencies {
    implementation("com.presagetech:smartspectra:3.5.0")
    implementation("androidx.camera:camera-view:1.6.0")
    implementation("androidx.activity:activity-ktx:1.10.1")
    implementation("androidx.core:core-ktx:1.18.0")
    implementation("androidx.lifecycle:lifecycle-runtime-ktx:2.10.0")
    implementation("androidx.webkit:webkit:1.14.0")
    testImplementation("junit:junit:4.13.2")
    testImplementation("org.json:json:20250517") // the real org.json; android.jar only has stubs
}
