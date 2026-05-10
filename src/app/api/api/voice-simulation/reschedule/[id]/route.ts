import { NextRequest, NextResponse } from 'next/server'
import { getBackendUrl, getBackendOrigin, getSocketUrl } from '@/lib/utils/backendUrl'

export async function PUT(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> | { id: string } }
) {
  try {
    // Handle both Promise and direct params (Next.js 13+ vs older versions)
    const resolvedParams = params instanceof Promise ? await params : params;
    const { id } = resolvedParams;
    
    if (!id) {
      console.error('❌ No ID provided in route params');
      return NextResponse.json({
        success: false,
        error: 'Simulation ID is required'
      }, { status: 400 });
    }
    
    const body = await request.json();
    const { newDate, voicePreference } = body;
    
    const backendUrl = process.env.NEXT_PUBLIC_BACKEND_URL || getSocketUrl();
    const authHeader = request.headers.get('authorization') || '';
    
    console.log('📅 Frontend API route: Rescheduling simulation:', {
      id,
      newDate,
      voicePreference
    });
    
    const response = await fetch(`${backendUrl}/api/voice-simulation/reschedule/${id}`, {
      method: 'PUT',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': authHeader
      },
      body: JSON.stringify({ newDate, voicePreference })
    });

    const contentType = response.headers.get('content-type');
    let responseData: any;
    
    if (contentType && contentType.includes('application/json')) {
      responseData = await response.json();
    } else {
      const text = await response.text();
      console.error('❌ Backend returned non-JSON:', text.substring(0, 200));
      return NextResponse.json({
        success: false,
        error: 'Invalid response from backend'
      }, { status: response.status || 500 });
    }

    if (!response.ok) {
      console.error('❌ Backend error:', {
        status: response.status,
        error: responseData
      });
      return NextResponse.json({
        success: false,
        error: responseData?.message || responseData?.error?.message || responseData?.error || 'Failed to reschedule simulation'
      }, { status: response.status });
    }

    console.log('✅ Frontend API route: Simulation rescheduled successfully');
    
    return NextResponse.json(responseData);
  } catch (error: any) {
    console.error('❌ Error in frontend API route:', error);
    return NextResponse.json({
      success: false,
      error: 'Failed to reschedule simulation'
    }, { status: 500 });
  }
}

