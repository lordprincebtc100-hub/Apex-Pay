/* This Source Code Form is subject to the terms of the Mozilla Public
 * License, v. 2.0. If a copy of the MPL was not distributed with this
 * file, You can obtain one at https://mozilla.org/MPL/2.0/. */

package com.luminatech.apexpay

object Money {
    fun format(minor: Long, currency: String): String {
        val sign = if (minor < 0) "-" else ""
        val abs = kotlin.math.abs(minor)
        val whole = abs / 100
        val frac = (abs % 100).toString().padStart(2, '0')
        return "$sign$currency $whole.$frac"
    }

    fun parseMajorToMinor(input: String): Long {
        val trimmed = input.trim()
        require(Regex("""^\d+(\.\d{1,2})?$""").matches(trimmed)) { "Enter an amount with up to two decimals" }
        val parts = trimmed.split('.')
        val whole = parts[0].toLong()
        val frac = (parts.getOrElse(1) { "" } + "00").take(2).toLong()
        val minor = whole * 100 + frac
        require(minor > 0) { "Amount must be positive" }
        return minor
    }
}
