plugins {
    id("com.android.application")
    id("org.jetbrains.kotlin.android")
}
android {
    namespace = "com.linguadesk.preview"
    compileSdk = 35
    defaultConfig {
        applicationId = "com.linguadesk.preview"
        minSdk = 26
        targetSdk = 35
        versionCode = 2
        versionName = "0.1.1-preview"
        testInstrumentationRunner = "androidx.test.runner.AndroidJUnitRunner"
    }
    compileOptions {
        sourceCompatibility = JavaVersion.VERSION_17
        targetCompatibility = JavaVersion.VERSION_17
    }
    kotlinOptions { jvmTarget = "17" }
    sourceSets["main"].assets.srcDir(layout.buildDirectory.dir("generated/linguadeskAssets"))
}
val prepareWeb by tasks.registering(Exec::class) {
    val repo = rootDir.parentFile
    val output = layout.buildDirectory.dir("generated/linguadeskAssets")
    inputs.dir(File(repo, "release-166"))
    inputs.dir(File(repo, "icons"))
    inputs.file(File(repo, "index.html"))
    inputs.dir(File(rootDir, "web"))
    inputs.file(File(rootDir, "tools/prepare_web.py"))
    outputs.dir(output)
    commandLine("python3", File(rootDir, "tools/prepare_web.py").absolutePath,
        "--repo", repo.absolutePath, "--output", output.get().asFile.absolutePath)
}
tasks.named("preBuild") { dependsOn(prepareWeb) }
dependencies {
    implementation("androidx.core:core-ktx:1.15.0")
    implementation("androidx.activity:activity-ktx:1.10.1")
    implementation("androidx.webkit:webkit:1.12.1")
    implementation("com.google.android.gms:play-services-auth:21.3.0")
    testImplementation("junit:junit:4.13.2")
}
