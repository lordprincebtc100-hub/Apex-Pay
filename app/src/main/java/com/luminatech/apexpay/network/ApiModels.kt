package com.luminatech.apexpay.network

data class WalletDto(
    val currency: String,
    val name: String,
    val symbol: String,
    val amountMinor: String,
    val display: String,
)

data class AccountDto(
    val handle: String,
    val displayName: String,
    val onboarded: Boolean,
)

data class MeDto(
    val banner: String,
    val account: AccountDto,
    val wallets: List<WalletDto>,
)

data class ActivityDto(
    val id: String,
    val type: String,
    val description: String,
    val createdAt: String,
    val currency: String,
    val display: String,
)

data class ApiError(val message: String)
