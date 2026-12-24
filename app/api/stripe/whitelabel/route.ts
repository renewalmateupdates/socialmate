import { NextResponse } from 'next/server'

// White Label came off sale on Dec 24, 2026. Nobody had bought it, and buying it
// changed nothing a customer or their client could see. The webhook still knows its
// two prices, so nothing about an existing subscription would change.
export async function POST() {
  return NextResponse.json({ error: 'White Label is not on sale right now.' }, { status: 410 })
}
