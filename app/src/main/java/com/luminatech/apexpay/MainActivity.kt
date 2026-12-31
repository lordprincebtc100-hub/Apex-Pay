package com.luminatech.apexpay

import android.os.Bundle
import androidx.activity.ComponentActivity
import androidx.activity.compose.setContent
import androidx.activity.enableEdgeToEdge
import androidx.compose.foundation.background
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.safeDrawingPadding
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Surface
import androidx.compose.material3.Text
import androidx.compose.ui.Modifier
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import androidx.lifecycle.viewmodel.compose.viewModel
import com.luminatech.apexpay.ui.ApexApp
import com.luminatech.apexpay.ui.ApexViewModel
import com.luminatech.apexpay.ui.theme.ApexPayTheme
import com.luminatech.apexpay.ui.theme.BannerBg
import com.luminatech.apexpay.ui.theme.BannerFg

class MainActivity : ComponentActivity() {
    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        enableEdgeToEdge()
        setContent {
            val viewModel: ApexViewModel = viewModel()
            ApexPayTheme {
                Surface(modifier = Modifier.fillMaxSize(), color = MaterialTheme.colorScheme.background) {
                    Column(modifier = Modifier.fillMaxSize().safeDrawingPadding()) {
                        Text(
                            text = "Sandbox: test money only, not an authorised payment service.",
                            modifier = Modifier
                                .fillMaxWidth()
                                .background(BannerBg)
                                .padding(12.dp),
                            color = BannerFg,
                            fontWeight = FontWeight.Bold,
                            style = MaterialTheme.typography.labelMedium,
                        )
                        ApexApp(viewModel)
                    }
                }
            }
        }
    }
}
