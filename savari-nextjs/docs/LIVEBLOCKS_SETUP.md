# Liveblocks Integration Guide

## 🎯 **Overview**

Our Liveblocks integration provides real-time commenting functionality for jobs with proper multi-operator isolation and quote-to-booking continuity.

## 🏗️ **Architecture**

### **Room ID Strategy**
- **Room Format**: `job-{jobId}` (e.g., `job-123`)
- **Continuity**: Comments persist when quotes become bookings
- **Isolation**: Operator-level access control prevents cross-tenant access

### **Access Control**
1. **Authentication**: User must be logged in
2. **Operator Selection**: User must have an active operator selected
3. **Job Ownership**: Job must belong to user's active operator
4. **Room Access**: Only granted after all checks pass

## 🔒 **Security Features**

### **Multi-Operator Isolation**
```typescript
// Auth endpoint checks:
if (jobRecord.operatorId !== session.user.activeOperatorId) {
  return new Response("Access denied", { status: 403 });
}
```

### **Quote-to-Booking Continuity**
```typescript
// Same room for quote and booking phases:
const roomId = `job-${jobId}`;  // No jobType prefix
```

## 🚀 **Usage**

### **Basic Implementation**
```tsx
import { LiveCommentsSidebar } from "~/components/features/jobs/shared/LiveComments";

<LiveCommentsSidebar 
  jobId={jobId} 
  jobType="quote" // or "booking" - doesn't affect room access
  className="ml-auto" 
/>
```

### **Features Available**
- ✅ Real-time commenting
- ✅ Thread resolution/unresolving  
- ✅ Auto-unresolve on new comments
- ✅ File uploads (configured)
- ✅ Operator isolation
- ✅ Quote-to-booking continuity
- ❌ Emoji reactions (hidden)
- ❌ Three-dots menu (hidden)

## 🔧 **Configuration**

### **Environment Variables**
```env
LIVEBLOCKS_SECRET_KEY=your_secret_key
NEXT_PUBLIC_LIVEBLOCKS_PUBLISHABLE_KEY=your_public_key
```

### **Database Requirements**
- Jobs table must have `operatorId` field
- User session must include `activeOperatorId`

## 🎨 **UI Features**

### **Comment States**
- **Unresolved**: Full opacity, red badge count
- **Resolved**: 60% opacity, green "All resolved" banner
- **Auto-unresolve**: Adding comments to resolved threads reopens them

### **Visual Indicators**
- **Badge**: Shows unresolved count in primary red color
- **Tooltip**: Clean theme-consistent styling
- **Sidebar**: Slide-out panel with full comment interface

## 🔍 **Troubleshooting**

### **Common Issues**

#### **"No active operator selected"**
- User needs to select an operator in the UI
- Check `session.user.activeOperatorId` exists

#### **"Access denied - job belongs to different operator"**
- Job belongs to different operator than user's active one
- Verify operator switching worked correctly

#### **Comments not persisting across quote→booking**
- Verify room ID format is `job-{jobId}` (no jobType prefix)
- Check both pages use same `jobId` parameter

## 📊 **Monitoring**

### **Console Logs**
The auth endpoint provides detailed logging:
```
🔐 Liveblocks auth request received
🔍 Checking operator access for job: { jobId: "123", userOperatorId: "op_abc" }
✅ Operator access verified for job: 123
✅ Liveblocks authorization successful
```

### **Error Responses**
- `401`: Not authenticated
- `403`: No operator or wrong operator 
- `404`: Job not found
- `500`: Server error

## 🚦 **Best Practices**

1. **Always check operator context** before rendering comments
2. **Use consistent jobId** across quote and booking pages
3. **Handle loading states** gracefully
4. **Monitor console logs** for access issues
5. **Test operator switching** scenarios thoroughly

## 🔄 **Migration Notes**

### **Breaking Changes from v1**
- Room IDs changed from `{jobType}-{jobId}` to `job-{jobId}`
- Added mandatory operator access control
- Existing comments in old format won't be accessible

### **Data Migration** (if needed)
If you have existing comments in the old format, you'll need to:
1. Export comments from old room IDs
2. Import to new `job-{jobId}` format
3. Update any hardcoded room references 