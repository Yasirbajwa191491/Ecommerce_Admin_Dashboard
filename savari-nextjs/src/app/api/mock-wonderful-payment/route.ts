import { NextRequest } from 'next/server';

export async function GET(request: NextRequest) {
    const searchParams = request.nextUrl.searchParams;
    const paymentIntent = searchParams.get('payment_intent');
    const returnUrl = searchParams.get('return_url');

    if (!paymentIntent || !returnUrl) {
        return new Response('Missing required parameters', { status: 400 });
    }

    // Mock successful payment page
    const html = `
<!DOCTYPE html>
<html lang="en">
<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <title>Mock Payment Processing</title>
    <style>
        body {
            font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif;
            margin: 0;
            padding: 20px;
            background: linear-gradient(135deg, #667eea 0%, #764ba2 100%);
            min-height: 100vh;
            display: flex;
            align-items: center;
            justify-content: center;
        }
        .container {
            background: white;
            padding: 40px;
            border-radius: 12px;
            box-shadow: 0 10px 30px rgba(0,0,0,0.2);
            text-align: center;
            max-width: 500px;
            width: 100%;
        }
        .logo {
            width: 100px;
            height: 100px;
            margin: 0 auto 20px;
            background: linear-gradient(135deg, #667eea 0%, #764ba2 100%);
            border-radius: 50%;
            display: flex;
            align-items: center;
            justify-content: center;
            color: white;
            font-size: 48px;
            font-weight: bold;
        }
        h1 {
            color: #333;
            margin-bottom: 16px;
        }
        p {
            color: #666;
            margin-bottom: 30px;
            line-height: 1.5;
        }
        .warning {
            background: #fff3cd;
            border: 1px solid #ffeaa7;
            color: #856404;
            padding: 15px;
            border-radius: 8px;
            margin-bottom: 30px;
        }
        .btn {
            display: inline-block;
            background: #28a745;
            color: white;
            padding: 12px 30px;
            text-decoration: none;
            border-radius: 6px;
            font-weight: 500;
            margin: 0 10px;
        }
        .btn:hover {
            background: #218838;
        }
        .btn-secondary {
            background: #6c757d;
        }
        .btn-secondary:hover {
            background: #545b62;
        }
    </style>
</head>
<body>
    <div class="container">
        <div class="logo">W</div>
        <h1>Mock Payment Gateway</h1>
        <div class="warning">
            <strong>Test Mode:</strong> This is a mock payment for testing purposes. 
            No real money will be charged.
        </div>
        <p>Payment ID: <code>${paymentIntent}</code></p>
        <p>This mock payment is triggered because the amount is below Wonderful's minimum limit (£5) or for testing purposes.</p>
        
        <div>
            <a href="${returnUrl}?payment_intent=${paymentIntent}&payment_intent_client_secret=mock_secret&redirect_status=succeeded" class="btn">
                ✓ Simulate Successful Payment
            </a>
            <a href="${returnUrl}?payment_intent=${paymentIntent}&payment_intent_client_secret=mock_secret&redirect_status=failed" class="btn btn-secondary">
                ✗ Simulate Failed Payment
            </a>
        </div>
    </div>
</body>
</html>`;

    return new Response(html, {
        headers: {
            'Content-Type': 'text/html',
        },
    });
}