plugins {
    alias(libs.plugins.android.application)
    alias(libs.plugins.kotlin.compose)
    alias(libs.plugins.google.devtools.ksp)
}

android {
    namespace = "com.example"
    compileSdk = 36
    defaultConfig {
        applicationId = "com.aistudio.apexpay.vhmrzt"
        minSdk = 24
        targetSdk = 36
        versionCode = 2
        versionName = "1.1.0-sandbox"
        testInstrumentationRunner = "androidx.test.runner.AndroidJUnitRunner"
        val portal = providers.environmentVariable("APEX_PORTAL_URL").orElse("").get()
        require(portal.isEmpty() || portal.matches(Regex("https://[A-Za-z0-9.-]+(?::[0-9]+)?/portal/?"))) {
            "APEX_PORTAL_URL must be the approved HTTPS portal endpoint."
        }
        buildConfigField("String", "APEX_PORTAL_URL", "\"$portal\"")

    }
    val signingPath = providers.environmentVariable("KEYSTORE_PATH").orNull
    val signingPassword = providers.environmentVariable("STORE_PASSWORD").orNull
    val signingAlias = providers.environmentVariable("KEY_ALIAS").orNull
    val signingKeyPassword = providers.environmentVariable("KEY_PASSWORD").orNull
    val signingValues = listOf(signingPath, signingPassword, signingAlias, signingKeyPassword)
    if (signingValues.any { !it.isNullOrBlank() }) {
        require(signingValues.all { !it.isNullOrBlank() }) { "Supply all four release signing variables or none." }
        signingConfigs.create("release") {
            storeFile = file(requireNotNull(signingPath))
            storePassword = signingPassword
            keyAlias = signingAlias
            keyPassword = signingKeyPassword
        }
    }
    buildTypes {
        release {
            isMinifyEnabled = true
            isShrinkResources = true
            proguardFiles(getDefaultProguardFile("proguard-android-optimize.txt"), "proguard-rules.pro")
            signingConfigs.findByName("release")?.let { signingConfig = it }
        }
    }
    compileOptions {
        sourceCompatibility = JavaVersion.VERSION_17
        targetCompatibility = JavaVersion.VERSION_17
    }
    buildFeatures { compose = true; buildConfig = true }
    testOptions { unitTests { isIncludeAndroidResources = true } }
}

dependencies {
    implementation(platform(libs.androidx.compose.bom))
    implementation(libs.androidx.activity.compose)
    implementation(libs.androidx.compose.material.icons.core)
    implementation(libs.androidx.compose.material.icons.extended)
    implementation(libs.androidx.compose.material3)
    implementation(libs.androidx.compose.ui)
    implementation(libs.androidx.compose.ui.graphics)
    implementation(libs.androidx.compose.ui.tooling.preview)
    implementation(libs.androidx.core.ktx)
    implementation(libs.androidx.lifecycle.runtime.compose)
    implementation(libs.androidx.lifecycle.runtime.ktx)
    implementation(libs.androidx.lifecycle.viewmodel.compose)
    implementation(libs.androidx.navigation.compose)
    implementation(libs.androidx.room.ktx)
    implementation(libs.androidx.room.runtime)
    implementation(libs.kotlinx.coroutines.android)
    implementation(libs.kotlinx.coroutines.core)
    implementation(libs.converter.moshi)
    implementation(libs.moshi.kotlin)
    implementation(libs.okhttp)
    implementation(libs.retrofit)
    testImplementation(libs.androidx.compose.ui.test.junit4)
    testImplementation(libs.androidx.core)
    testImplementation(libs.androidx.junit)
    testImplementation(libs.junit)
    testImplementation(libs.kotlinx.coroutines.test)
    testImplementation(libs.robolectric)
    androidTestImplementation(platform(libs.androidx.compose.bom))
    androidTestImplementation(libs.androidx.compose.ui.test.junit4)
    androidTestImplementation(libs.androidx.espresso.core)
    androidTestImplementation(libs.androidx.junit)
    androidTestImplementation(libs.androidx.runner)
    debugImplementation(libs.androidx.compose.ui.test.manifest)
    debugImplementation(libs.androidx.compose.ui.tooling)
    ksp(libs.androidx.room.compiler)
    ksp(libs.moshi.kotlin.codegen)
}
