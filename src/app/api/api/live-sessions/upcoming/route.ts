import { NextRequest, NextResponse } from 'next/server'
import { getBackendUrl, getBackendOrigin, getSocketUrl } from '@/lib/utils/backendUrl'

export async function GET(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url)
    const queryString = searchParams.toString()
    
    // Call backend upcoming sessions API
    const backendUrl = `${process.env.NEXT_PUBLIC_API_URL || getBackendUrl()}/live-sessions/upcoming${queryString ? `?${queryString}` : ''}`
    
    const response = await fetch(backendUrl, {
      method: 'GET',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': request.headers.get('authorization') || ''
      }
    })

    const data = await response.json()
    
    if (!response.ok) {
      return NextResponse.json(
        { success: false, error: data.error || 'Failed to fetch upcoming sessions' },
        { status: response.status }
      )
    }

    return NextResponse.json(data)
  } catch (error) {
    console.error('Error in upcoming sessions API:', error)
    return NextResponse.json(
      { success: false, error: 'Internal server error' },
      { status: 500 }
    )
  }
}
