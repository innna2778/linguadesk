plugins {
    id("com.android.application")
    id("org.jetbrains.kotlin.android")
}
android {
    namespace = "com.linguadesk.preview"
    compileSdk = 35
    defaultConfig {
        applicationId = "com.linguadesk"
        minSdk = 26
        targetSdk = 35
        versionCode = 39
        versionName = "1.0.0-rc.37"
        testInstrumentationRunner = "androidx.test.runner.AndroidJUnitRunner"
    }
    signingConfigs {
        create("release") {
            val path = System.getenv("LINGUADESK_KEYSTORE_PATH")
            if (!path.isNullOrBlank()) {
                storeFile = file(path)
                storePassword = System.getenv("LINGUADESK_KEYSTORE_PASSWORD")
                keyAlias = "linguadesk"
                keyPassword = storePassword
                storeType = "PKCS12"
            }
        }
    }
    buildTypes {
        getByName("debug") {
            applicationIdSuffix = ".preview"
            versionNameSuffix = "-debug"
        }
        getByName("release") {
            signingConfig = signingConfigs.getByName("release")
            isMinifyEnabled = false
        }
    }
    compileOptions {
        sourceCompatibility = JavaVersion.VERSION_17
        targetCompatibility = JavaVersion.VERSION_17
    }
    kotlinOptions { jvmTarget = "17" }
    packaging { resources { merges += setOf("META-INF/LICENSE", "META-INF/NOTICE", "META-INF/LICENSE.txt", "META-INF/NOTICE.txt", "META-INF/DEPENDENCIES", "META-INF/*.md", "META-INF/LICENSE*", "META-INF/NOTICE*", "META-INF/CHANGELOG*", "META-INF/CONTRIBUTORS*") } }
    androidResources { noCompress += listOf("ogg", "mp3") }
    sourceSets["main"].assets.srcDir(layout.buildDirectory.dir("generated/linguadeskAssets"))
}
val prepareWeb by tasks.registering(Exec::class) {
    val repo = rootDir.parentFile
    val output = layout.buildDirectory.dir("generated/linguadeskAssets")
    inputs.dir(File(repo, "release-166"))
    inputs.dir(File(repo, "icons"))
    inputs.file(File(rootDir, "app/src/main/res/mipmap-xxxhdpi/ic_linguadesk.png"))
    inputs.file(File(repo, "index.html"))
    inputs.dir(File(rootDir, "web"))
    inputs.dir(File(rootDir, "wallpapers-rc12"))
    inputs.dir(File(rootDir, "third-party"))
    inputs.file(File(rootDir, "tools/prepare_web.py"))
    inputs.file(File(rootDir, "tools/render_music.py"))
    outputs.dir(output)
    commandLine("python3", File(rootDir, "tools/prepare_web.py").absolutePath,
        "--repo", repo.absolutePath, "--output", output.get().asFile.absolutePath)
}
val renderMusic by tasks.registering(Exec::class) {
    val repo = rootDir.parentFile
    val output = layout.buildDirectory.dir("generated/linguadeskMusic")
    inputs.file(File(repo, "release-166/js/immersion-global-fullscreen-238.js"))
    inputs.file(File(rootDir, "tools/render_music.py"))
    inputs.file(File(rootDir, "tools/render_extended_music.py"))
    inputs.dir(File(rootDir, "music-original"))
    outputs.dir(output)
    commandLine("python3", File(rootDir, "tools/render_extended_music.py").absolutePath,
        "--repo", repo.absolutePath, "--output", output.get().dir("music").asFile.absolutePath)
}
android.sourceSets["main"].assets.srcDir(layout.buildDirectory.dir("generated/linguadeskMusic"))
android.sourceSets["main"].assets.srcDir(rootProject.file(".gradle/ld-voicevox/assets"))
android.sourceSets["main"].jniLibs.srcDir(rootProject.file(".gradle/ld-voicevox/jni"))
tasks.named("preBuild") { dependsOn(prepareWeb, renderMusic) }
dependencies {
    // Official, SHA256-pinned AAR downloaded by tools/prepare_neural_voice.py.
    implementation(files(rootProject.file(".gradle/ld-native-deps/sherpa-onnx-static-link-onnxruntime-1.13.5.aar")))
    implementation("org.apache.commons:commons-compress:1.27.1")
    implementation(files(rootProject.file(".gradle/ld-voicevox/voicevoxcore-android.aar")))
    implementation("com.google.code.gson:gson:2.11.0")
    implementation("jakarta.annotation:jakarta.annotation-api:2.1.1")
    implementation("jakarta.validation:jakarta.validation-api:3.0.2")
    // Offline Japanese morphological readings; only used by Japanese neural TTS.
    implementation("com.atilika.kuromoji:kuromoji-ipadic:0.9.0")
    implementation("androidx.core:core-ktx:1.15.0")
    implementation("androidx.activity:activity-ktx:1.10.1")
    implementation("androidx.webkit:webkit:1.12.1")
    implementation("com.google.android.gms:play-services-auth:21.3.0")
    implementation("androidx.work:work-runtime-ktx:2.10.0")
    testImplementation("junit:junit:4.13.2")
    testImplementation("org.json:json:20250107")
}

// Never make an unsigned release APK or silently fall back to the debug certificate.
val checkReleaseSigning by tasks.registering {
    doLast {
        val path = System.getenv("LINGUADESK_KEYSTORE_PATH")
        require(!path.isNullOrBlank() && file(path).isFile &&
            !System.getenv("LINGUADESK_KEYSTORE_PASSWORD").isNullOrBlank()) {
            "Release signing requires the owner-controlled PKCS12 key and password."
        }
    }
}
tasks.matching { it.name == "preReleaseBuild" }.configureEach {
    dependsOn(checkReleaseSigning)
}



