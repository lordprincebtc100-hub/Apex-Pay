package com.example.data

/** Guardrails for synthetic transactions, not a production money or accounting model. */
object DemoSafety {
    fun validAmount(value: Double): Boolean = value.isFinite() && value > 0.0
    fun validFee(value: Double): Boolean = value.isFinite() && value >= 0.0
    fun canDebit(balance: Double, amount: Double): Boolean =
        balance.isFinite() && validAmount(amount) && balance >= amount && balance - amount < balance
    fun canCredit(balance: Double, amount: Double): Boolean =
        balance.isFinite() && balance >= 0.0 && validAmount(amount) &&
            (balance + amount).isFinite() && balance + amount > balance
}
