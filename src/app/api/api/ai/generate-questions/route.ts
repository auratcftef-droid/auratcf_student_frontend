import { NextRequest, NextResponse } from 'next/server'
import { getBackendUrl, getBackendOrigin, getSocketUrl } from '@/lib/utils/backendUrl'

export async function POST(request: NextRequest) {
  try {
    const { content, lessonTitle, courseTitle } = await request.json()
    
    if (!content || !lessonTitle || !courseTitle) {
      return NextResponse.json(
        { success: false, error: 'Missing required fields' },
        { status: 400 }
      )
    }

    // Call backend AI service
    const response = await fetch(`${process.env.NEXT_PUBLIC_API_URL || getSocketUrl()}/api/ai/generate-questions`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': request.headers.get('authorization') || ''
      },
      body: JSON.stringify({
        content,
        lessonTitle,
        courseTitle
      })
    })

    const data = await response.json()
    
    if (!response.ok) {
      return NextResponse.json(
        { success: false, error: data.error || 'Failed to generate questions' },
        { status: response.status }
      )
    }

    return NextResponse.json(data)
  } catch (error) {
    console.error('Error in generate-questions API:', error)
    return NextResponse.json(
      { success: false, error: 'Internal server error' },
      { status: 500 }
    )
  }
}

