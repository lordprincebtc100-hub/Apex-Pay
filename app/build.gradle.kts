plugins {
  alias(libs.plugins.android.application)
  alias(libs.plugins.kotlin.compose)
}

android {
  namespace = "com.luminatech.apexpay"
  compileSdk { version = release(36) { minorApiLevel = 1 } }

  defaultConfig {
    applicationId = "com.luminatech.apexpay"
    minSdk = 24
    targetSdk = 36
    versionCode = 2
    versionName = "0.2.0-sandbox"
    testInstrumentationRunner = "androidx.test.runner.AndroidJUnitRunner"
    buildConfigField("String", "API_BASE_URL", "\"${project.findProperty("apexApiBaseUrl") ?: "https://example.invalid"}\"")
  }

  buildTypes {
    debug {
      isMinifyEnabled = false
      buildConfigField("String", "API_BASE_URL", "\"${project.findProperty("apexApiBaseUrl") ?: "http://10.0.2.2:3000"}\"")
    }
    release {
      isMinifyEnabled = true
      isShrinkResources = true
      proguardFiles(getDefaultProguardFile("proguard-android-optimize.txt"), "proguard-rules.pro")
    }
  }
  compileOptions {
    sourceCompatibility = JavaVersion.VERSION_17
    targetCompatibility = JavaVersion.VERSION_17
  }
  buildFeatures {
    compose = true
    buildConfig = true
  }
  testOptions { unitTests { isIncludeAndroidResources = true } }
}

dependencies {
  implementation(platform(libs.androidx.compose.bom))
  implementation(libs.androidx.activity.compose)
  implementation(libs.androidx.compose.material3)
  implementation(libs.androidx.compose.ui)
  implementation(libs.androidx.compose.ui.tooling.preview)
  implementation(libs.androidx.core.ktx)
  implementation(libs.androidx.lifecycle.runtime.ktx)
  implementation(libs.okhttp)
  implementation("androidx.security:security-crypto:1.1.0-alpha06")
  implementation(libs.kotlinx.coroutines.android)
  testImplementation(libs.junit)
  debugImplementation(libs.androidx.compose.ui.tooling)
}
