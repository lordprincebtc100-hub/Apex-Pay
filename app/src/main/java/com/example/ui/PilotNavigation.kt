package com.example.ui

import android.content.Intent
import android.net.Uri
import androidx.compose.foundation.Image
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.items
import androidx.compose.foundation.text.KeyboardOptions
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.filled.AccountBalanceWallet
import androidx.compose.material.icons.filled.History
import androidx.compose.material.icons.filled.Settings
import androidx.compose.material.icons.filled.Language
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.runtime.saveable.rememberSaveable
import androidx.compose.ui.Modifier
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.platform.testTag
import androidx.compose.ui.res.painterResource
import androidx.compose.ui.text.input.KeyboardType
import androidx.compose.ui.unit.dp
import androidx.lifecycle.compose.collectAsStateWithLifecycle
import com.example.BuildConfig
import com.example.R
import com.example.data.WalletEntity
import java.math.BigDecimal
import java.text.NumberFormat
import java.util.Locale
import java.text.DateFormat
import java.util.Date
import kotlinx.coroutines.launch

private enum class PilotTab(val title:String) { Wallet("Wallet"), History("History"), Remit("Remit"), Settings("Settings") }
private enum class DemoAction(val title:String) { Fund("Fund demo wallet"), Send("Send demo funds"), Buy("Simulate crypto purchase"), Sell("Simulate crypto sale"), Bill("Simulate bill payment"), Airtime("Simulate airtime recharge") }

@OptIn(ExperimentalMaterial3Api::class)
@Composable
fun PilotNavigation(viewModel:ApexViewModel) {
    var tab by rememberSaveable { mutableStateOf(PilotTab.Wallet) }
    val wallets by viewModel.wallets.collectAsStateWithLifecycle()
    val transactions by viewModel.transactions.collectAsStateWithLifecycle()
    val frozen by viewModel.isAccountFrozen.collectAsStateWithLifecycle()
    val dark by viewModel.isDarkMode.collectAsStateWithLifecycle()
    val snack=remember { SnackbarHostState() }
    val scope=rememberCoroutineScope()
    val context=LocalContext.current
    var action by remember { mutableStateOf<DemoAction?>(null) }
    var selected by remember { mutableStateOf<WalletEntity?>(null) }
    var reset by remember { mutableStateOf(false) }
    var refreshing by remember { mutableStateOf(false) }
    var busy by remember { mutableStateOf(false) }
    fun message(text:String){scope.launch { snack.showSnackbar(text) }}
    fun choose(wallet:WalletEntity, op:DemoAction){selected=wallet;action=op}
    Scaffold(topBar={TopAppBar(title={Row(horizontalArrangement=Arrangement.spacedBy(10.dp)){
        Image(painterResource(R.drawable.img_app_logo),null,Modifier.size(32.dp));Text("Apex-Pay")
    }})},bottomBar={NavigationBar{
        PilotTab.entries.forEach { item ->
            val icon=when(item){PilotTab.Wallet->Icons.Filled.AccountBalanceWallet;PilotTab.History->Icons.Filled.History;PilotTab.Remit->Icons.Filled.Language;PilotTab.Settings->Icons.Filled.Settings}
            NavigationBarItem(selected=item==tab,onClick={tab=item},icon={Icon(icon,null)},label={Text(item.title)},modifier=Modifier.testTag("pilot_"+item.name.lowercase()))
        }
    }},snackbarHost={SnackbarHost(snack)}) { padding ->
        when(tab){
            PilotTab.Wallet -> LazyColumn(Modifier.fillMaxSize().padding(padding),contentPadding=PaddingValues(16.dp),verticalArrangement=Arrangement.spacedBy(12.dp)){
                item{
                    Text("Synthetic wallets",style=MaterialTheme.typography.headlineSmall)
                    Text("Software testing only. Balances do not represent customer money.")
                    if(frozen) Text("Demo account frozen",color=MaterialTheme.colorScheme.error)
                    OutlinedButton(onClick={refreshing=true;viewModel.refreshMarketRates{ok->refreshing=false;message(if(ok)"Reference rates updated" else "Reference rates unavailable")}},enabled=!refreshing){Text(if(refreshing)"Refreshing…" else "Refresh reference rates")}
                }
                items(wallets.sortedBy{it.currencyCode},key={it.currencyCode}){row->
                    ElevatedCard(Modifier.fillMaxWidth()){
                        Column(Modifier.padding(16.dp),verticalArrangement=Arrangement.spacedBy(8.dp)){
                            Text(row.currencyName,style=MaterialTheme.typography.titleMedium)
                            Text(row.currencySymbol+fmt(row.balance,row.isCrypto),style=MaterialTheme.typography.headlineSmall)
                            Text("Reference: ₦"+fmt(row.rateToNgn,false)+" per "+row.currencyCode)
                            Row(horizontalArrangement=Arrangement.spacedBy(8.dp)){
                                Button(onClick={choose(row,DemoAction.Fund)},enabled=!frozen&&!busy){Text("Fund")}
                                OutlinedButton(onClick={choose(row,DemoAction.Send)},enabled=!frozen&&!busy){Text("Send")}
                            }
                            if(row.isCrypto) Row(horizontalArrangement=Arrangement.spacedBy(8.dp)){
                                OutlinedButton(onClick={choose(row,DemoAction.Buy)},enabled=!frozen&&!busy){Text("Buy (NGN)")}
                                OutlinedButton(onClick={choose(row,DemoAction.Sell)},enabled=!frozen&&!busy){Text("Sell")}
                            }
                            if(row.currencyCode=="NGN") Row(horizontalArrangement=Arrangement.spacedBy(8.dp)){
                                OutlinedButton(onClick={choose(row,DemoAction.Bill)},enabled=!frozen&&!busy){Text("Bill")}
                                OutlinedButton(onClick={choose(row,DemoAction.Airtime)},enabled=!frozen&&!busy){Text("Airtime")}
                            }
                        }
                    }
                }
            }
            PilotTab.History -> LazyColumn(Modifier.fillMaxSize().padding(padding),contentPadding=PaddingValues(16.dp),verticalArrangement=Arrangement.spacedBy(10.dp)){
                item{Text("Demo activity",style=MaterialTheme.typography.headlineSmall);Text("Synthetic records only; not evidence of real payments.")}
                if(transactions.isEmpty())item{Text("No demo transactions yet.")}
                items(transactions,key={it.id}){tx->
                    ElevatedCard(Modifier.fillMaxWidth()){Column(Modifier.padding(16.dp)){
                        Text(tx.description,style=MaterialTheme.typography.titleMedium)
                        Text(tx.currency+" "+fmt(tx.amount,tx.currency in setOf("BTC","ETH","USDT")))
                        Text(DateFormat.getDateTimeInstance().format(Date(tx.timestamp)),style=MaterialTheme.typography.bodySmall)
                        TextButton(onClick={viewModel.generateTransactionPdf(context,tx){file->
                            if(file==null) message("Receipt unavailable.") else try{
                                val uri=androidx.core.content.FileProvider.getUriForFile(context,context.packageName+".fileprovider",file)
                                val send=Intent(Intent.ACTION_SEND).apply{type="application/pdf";putExtra(Intent.EXTRA_STREAM,uri);addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION)}
                                context.startActivity(Intent.createChooser(send,"Share synthetic record"))
                            }catch(_:Exception){message("Unable to share record.")}
                        }}){Text("Share demo record")}
                    }}
                }
            }
            PilotTab.Remit -> LazyColumn(Modifier.fillMaxSize().padding(padding),contentPadding=PaddingValues(16.dp),verticalArrangement=Arrangement.spacedBy(12.dp)){
                item{
                    Text("UK → Nigeria",style=MaterialTheme.typography.headlineSmall)
                    ElevatedCard(Modifier.fillMaxWidth()){Column(Modifier.padding(16.dp),verticalArrangement=Arrangement.spacedBy(8.dp)){
                        Text("GBP collection",style=MaterialTheme.typography.titleLarge)
                        Text("Tink Open Banking integration sandbox. Use approved tester accounts and Demo Bank only.")
                        Button(onClick={try{context.startActivity(Intent(Intent.ACTION_VIEW,Uri.parse(BuildConfig.APEX_PORTAL_URL)))}catch(_:Exception){message("Browser unavailable.")}},enabled=BuildConfig.APEX_PORTAL_URL.isNotBlank()){Text("Open secure sandbox portal")}
                        if(BuildConfig.APEX_PORTAL_URL.isBlank())Text("Sandbox portal not configured for this build.")
                    }}
                }
                item{ElevatedCard(Modifier.fillMaxWidth()){Column(Modifier.padding(16.dp)){Text("NGN payout",style=MaterialTheme.typography.titleLarge);Text("Not connected. A regulated FX and Nigerian payout partner must be onboarded and tested before sending real money.")}}}
            }
            PilotTab.Settings -> Column(Modifier.fillMaxSize().padding(padding).padding(16.dp),verticalArrangement=Arrangement.spacedBy(16.dp)){
                Text("Sandbox settings",style=MaterialTheme.typography.headlineSmall)
                Row(Modifier.fillMaxWidth(),horizontalArrangement=Arrangement.SpaceBetween){Text("Dark mode");Switch(dark,{viewModel.setDarkMode(it)})}
                Row(Modifier.fillMaxWidth(),horizontalArrangement=Arrangement.SpaceBetween){Text("Freeze demo account");Switch(frozen,{viewModel.toggleAccountFreeze(it)})}
                Text("Real identity verification, safeguarding, bank settlement, cards, lending, CBDC and staking are not activated.")
                OutlinedButton(onClick={reset=true},enabled=!busy){Text("Reset demo data")}
            }
        }
    }
    val op=action;val row=selected
    if(op!=null&&row!=null){
        var input by rememberSaveable {mutableStateOf("")}
        val currency=if(op==DemoAction.Buy)"NGN" else row.currencyCode
        val amount=input.toBigDecimalOrNull()
        val valid=amount!=null&&amount>BigDecimal.ZERO&&amount<=BigDecimal("1000000000")&&amount.scale()<=(if(currency in setOf("BTC","ETH","USDT"))8 else 2)
        AlertDialog(onDismissRequest={if(!busy){action=null;selected=null}},title={Text(op.title)},text={
            Column{Text("Synthetic data only.");OutlinedTextField(input,{if(it.length<=24&&it.matches(Regex("[0-9]*[.]?[0-9]*")))input=it},label={Text("Amount ("+currency+")")},singleLine=true,keyboardOptions=KeyboardOptions(keyboardType=KeyboardType.Decimal),enabled=!busy)}
        },confirmButton={Button(onClick={
            val value=amount?.toDouble()?:return@Button
            busy=true
            val result:(Boolean,String)->Unit={_,text->busy=false;action=null;selected=null;message(text)}
            when(op){
                DemoAction.Fund->viewModel.depositMoney(value,row.currencyCode,result)
                DemoAction.Send->viewModel.sendMoney(value,"demo recipient",row.currencyCode,result)
                DemoAction.Buy->viewModel.buyCrypto(value,row.currencyCode,result)
                DemoAction.Sell->viewModel.sellCrypto(value,row.currencyCode,result)
                DemoAction.Bill->viewModel.payBill("Demo",value,"Demo",result)
                DemoAction.Airtime->viewModel.purchaseAirtime("Demo",value,"Demo",result)
            }
        },enabled=valid&&!busy){Text(if(busy)"Recording…" else "Confirm demo")}},dismissButton={TextButton(onClick={action=null;selected=null},enabled=!busy){Text("Cancel")}})
    }
    if(reset)AlertDialog(onDismissRequest={reset=false},title={Text("Reset synthetic data?")},text={Text("All local demo transactions will be removed.")},confirmButton={Button(onClick={viewModel.resetAllData();reset=false}){Text("Reset")}},dismissButton={TextButton(onClick={reset=false}){Text("Cancel")}})
}
private fun fmt(amount:Double,crypto:Boolean)=NumberFormat.getNumberInstance(Locale.getDefault()).apply{maximumFractionDigits=if(crypto)8 else 2;minimumFractionDigits=if(crypto)0 else 2}.format(amount)
