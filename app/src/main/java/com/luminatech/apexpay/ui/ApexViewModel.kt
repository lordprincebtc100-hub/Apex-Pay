package com.luminatech.apexpay.ui

import android.app.Application
import androidx.lifecycle.AndroidViewModel
import androidx.lifecycle.viewModelScope
import com.luminatech.apexpay.data.SessionStore
import com.luminatech.apexpay.network.ActivityDto
import com.luminatech.apexpay.network.ApexApi
import com.luminatech.apexpay.network.MeDto
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.StateFlow
import kotlinx.coroutines.launch
import kotlinx.coroutines.withContext

data class UiState(
    val loading: Boolean = false,
    val paired: Boolean = false,
    val me: MeDto? = null,
    val activity: List<ActivityDto> = emptyList(),
    val quotes: String = "",
    val statement: String = "",
    val error: String? = null,
    val notice: String? = null,
)

class ApexViewModel(application: Application) : AndroidViewModel(application) {
    private val store = SessionStore(application)
    private val api = ApexApi(tokenProvider = { store.token() })
    private val _state = MutableStateFlow(UiState(paired = store.token() != null))
    val state: StateFlow<UiState> = _state

    init {
        if (store.token() != null) refresh()
    }

    fun claim(code: String) = runTask {
        val token = api.claim(code.trim())
        store.saveToken(token)
        _state.value = _state.value.copy(paired = true)
        refreshInternal()
    }

    fun refresh() = runTask { refreshInternal() }

    fun onboard(name: String, handle: String) = runTask {
        api.onboard(name, handle)
        refreshInternal()
    }

    fun fund(currency: String, amount: String) = runTask {
        api.fund(currency, amount)
        refreshInternal()
        _state.value = _state.value.copy(notice = "Sandbox ledger updated.")
    }

    fun send(handle: String, currency: String, amount: String) = runTask {
        api.send(handle, currency, amount)
        refreshInternal()
        _state.value = _state.value.copy(notice = "Sandbox ledger updated.")
    }

    fun receive(handle: String, currency: String, amount: String) = runTask {
        api.receive(handle, currency, amount)
        refreshInternal()
        _state.value = _state.value.copy(notice = "Sandbox ledger updated.")
    }

    fun loadStatement() = runTask {
        val csv = api.statementCsv()
        _state.value = _state.value.copy(statement = csv, notice = "Statement downloaded from the server.")
    }

    fun signOut() {
        store.clear()
        _state.value = UiState(paired = false)
    }

    private suspend fun refreshInternal() {
        val me = api.me()
        val activity = if (me.account.onboarded) api.activity() else emptyList()
        val quotes = if (me.account.onboarded) api.quotes().optJSONObject("ratesToNgn")?.toString().orEmpty() else ""
        _state.value = _state.value.copy(me = me, activity = activity, quotes = quotes, error = null)
    }

    private fun runTask(block: suspend () -> Unit) {
        viewModelScope.launch {
            _state.value = _state.value.copy(loading = true, error = null, notice = null)
            try {
                withContext(Dispatchers.IO) { block() }
            } catch (error: Exception) {
                _state.value = _state.value.copy(error = error.message ?: "Request failed")
            } finally {
                _state.value = _state.value.copy(loading = false)
            }
        }
    }
}
