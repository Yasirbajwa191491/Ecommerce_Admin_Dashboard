'use client'

import { useQueryClient } from "@tanstack/react-query";
import Image from "next/image";
import { useEffect, useRef, useState } from "react";
import { toast } from "sonner";
import stringToColor from "string-to-color";
import { UnsavedChangesBar } from "~/components/features/account/UnsavedChangesBar";
import { Avatar, AvatarFallback } from "~/components/ui/avatar";
import { Button } from "~/components/ui/button";
import { Input } from "~/components/ui/input";
import { Label } from "~/components/ui/label";
import { Separator } from "~/components/ui/separator";
import { Skeleton } from "~/components/ui/skeleton";
import { UI_TEXT, VALIDATION_MESSAGES } from "~/constants/accountSettings";
import { useUploadUserImage, useUserProfile } from "~/hooks/queries/use-user-profile";
import { authClient } from '~/lib/auth/auth-client';



function isAlpha(str: string) {
  return /^[A-Za-z ]{2,50}$/.test(str);
}

export default function Settings2() {
  const queryClient = useQueryClient();
  const {
    profile,
    isLoading: profileLoading,
    updateProfile,
    isUpdating,
    changePassword,
    isChangingPassword,
  } = useUserProfile();

  const [profileImg, setProfileImg] = useState<string>("");
  const [imgPreview, setImgPreview] = useState<string | null>(null);
  const [imgError, setImgError] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const [firstName, setFirstName] = useState("");
  const [lastName, setLastName] = useState("");
  const [nameError, setNameError] = useState<{ first?: string; last?: string }>({});
  const [profileLoaded, setProfileLoaded] = useState(false);

  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [errors, setErrors] = useState({ current: "", new: "", confirm: "" });
  const [loading, setLoading] = useState(false);

  const [imgPreviewFile, setImgPreviewFile] = useState<File | null>(null);
  const [initialProfile, setInitialProfile] = useState({ firstName: "", lastName: "", profileImg: "" });

  const initialPasswordState = { currentPassword: '', newPassword: '', confirmPassword: '' };
  const [initialPassword, setInitialPassword] = useState(initialPasswordState);
  const [initialBackgroundColor, setInitialBackgroundColor] = useState("#000"); // fallback color


  const uploadUserImage = useUploadUserImage();

  useEffect(() => {
    if (profile && !profileLoaded) {
      const { name, image, firstName, lastName } = profile;

      let first = '';
      let last = '';

      if (firstName?.trim() && lastName?.trim()) {
        first = firstName.trim();
        last = lastName.trim();

      } else if (name) {
        const parts = name.trim().split(' ');
        first = parts[0] || '';
        last = parts.slice(1).join(' ') || '';
      }
      const color = stringToColor(`${first} ${last}`);
      setInitialBackgroundColor(color);
      setFirstName(first);
      setLastName(last);
      setProfileImg(image || "");
      setInitialProfile({ firstName: first, lastName: last, profileImg: image || "" });
      setInitialPassword(initialPasswordState);
      setCurrentPassword('');
      setNewPassword('');
      setConfirmPassword('');
      setImgPreview(null);
      setImgPreviewFile(null);
      setProfileLoaded(true);
    }
  }, [profile, profileLoaded]);

  const hasChanges =
    firstName !== initialProfile.firstName ||
    lastName !== initialProfile.lastName ||
    !!imgPreviewFile ||
    (!!profileImg && profileImg !== initialProfile.profileImg) ||
    currentPassword !== initialPassword.currentPassword ||
    newPassword !== initialPassword.newPassword ||
    confirmPassword !== initialPassword.confirmPassword;

  const handleSave = async () => {
    setLoading(true);

    let didProfileUpdate = false;
    let didPasswordChange = false;
    let allSucceeded = true;

    try {
      // --- Name validation ---
      let isValidName = true;
      if (firstName !== initialProfile.firstName) {
        if (!isAlpha(firstName)) {
          setNameError((prev) => ({ ...prev, first: VALIDATION_MESSAGES.ALPHA_ONLY }));
          isValidName = false;
        } else {
          setNameError((prev) => ({ ...prev, first: undefined }));
        }
      }
      if (lastName !== initialProfile.lastName) {
        if (!isAlpha(lastName)) {
          setNameError((prev) => ({ ...prev, last: VALIDATION_MESSAGES.ALPHA_ONLY }));
          isValidName = false;
        } else {
          setNameError((prev) => ({ ...prev, last: undefined }));
        }
      }
      if (!isValidName) {
        setLoading(false);
        return;
      }

      // --- Profile Update ---
      let imageUrl = profileImg;
      try {
        if (imgPreviewFile) {
          imageUrl = await uploadUserImage.mutateAsync(imgPreviewFile);
        }

        if (
          firstName !== initialProfile.firstName ||
          lastName !== initialProfile.lastName ||
          !!imgPreviewFile ||
          (!!profileImg && profileImg !== initialProfile.profileImg)
        ) {
          await updateProfile({ firstName, lastName, image: imageUrl });
          setInitialProfile({ firstName, lastName, profileImg: imageUrl });
          setProfileImg(imageUrl);
          setImgPreviewFile(null);
          setImgPreview(null);
          didProfileUpdate = true;
        }
      } catch (error) {
        allSucceeded = false;
      }

      // --- Password Change ---
      try {
        if (
          currentPassword !== initialPassword.currentPassword ||
          newPassword !== initialPassword.newPassword ||
          confirmPassword !== initialPassword.confirmPassword
        ) {
          let valid = true;
          const newErrors = { current: "", new: "", confirm: "" };
          if (!currentPassword) {
            newErrors.current = VALIDATION_MESSAGES.CURRENT_REQUIRED;
            valid = false;
          }
          if (!newPassword) {
            newErrors.new = VALIDATION_MESSAGES.NEW_REQUIRED;
            valid = false;
          } else {
            const pwErr = validatePassword(newPassword);
            if (pwErr) {
              newErrors.new = pwErr;
              valid = false;
            }
          }
          if (!confirmPassword) {
            newErrors.confirm = VALIDATION_MESSAGES.CONFIRM_REQUIRED;
            valid = false;
          } else if (confirmPassword !== newPassword) {
            newErrors.confirm = VALIDATION_MESSAGES.PASSWORD_MISMATCH;
            valid = false;
          }
          if (currentPassword && newPassword && currentPassword === newPassword) {
            newErrors.new = "New password must be different from the current password.";
            valid = false;
          }

          setErrors(newErrors);

          if (valid) {
            await changePassword({ currentPassword, newPassword });
            setInitialPassword(initialPasswordState);
            setCurrentPassword('');
            setNewPassword('');
            setConfirmPassword('');
            didPasswordChange = true;
          }
        }
      } catch (error) {
        allSucceeded = false;
      }

      // --- Invalidate only if profile updated ---
      if (didProfileUpdate) {
        await queryClient.invalidateQueries({ queryKey: ["user-profile"] });
        await authClient.getSession({ query: { disableCookieCache: true } });
        queryClient.invalidateQueries({ queryKey: ["auth", "session"] });
      }

      // ✅ Final toast if everything succeeded
      if ((didProfileUpdate || didPasswordChange) && allSucceeded) {
        toast.success("Profile updated successfully");
      }
    } finally {
      setLoading(false);
    }
  };


  const handleReset = () => {
    setFirstName(initialProfile.firstName);
    setLastName(initialProfile.lastName);
    setProfileImg(initialProfile.profileImg);
    setImgPreview(null);
    setImgPreviewFile(null);
    setNameError({});
    setCurrentPassword(initialPassword.currentPassword);
    setNewPassword(initialPassword.newPassword);
    setConfirmPassword(initialPassword.confirmPassword);
    setErrors({ current: '', new: '', confirm: '' });
  };

  if (!profileLoaded || profileLoading) {
    return (
      <div className="max-w-5xl mx-auto px-4 md:px-0 py-10">
        <section className="mb-12 grid grid-cols-1 gap-4 lg:grid-cols-8">
          <div className="col-span-8 lg:col-span-4">
            <Skeleton className="h-6 w-48 mb-2" />
            <Skeleton className="h-4 w-64 mb-4" />
          </div>
          <div className="col-span-8 space-y-4 md:space-y-6 lg:col-span-4">
            <div className="flex flex-col items-center gap-2 w-full mb-2">
              <Skeleton className="h-24 w-24 rounded-full" />
              <Skeleton className="h-8 w-32 mt-2" />
            </div>
            <Skeleton className="h-5 w-24" />
            <Skeleton className="h-10 w-full" />
            <Skeleton className="h-5 w-24" />
            <Skeleton className="h-10 w-full" />
            <Skeleton className="h-10 w-32" />
          </div>
        </section>
        <Skeleton className="h-px w-full my-10" />
        <section className="mb-12 grid grid-cols-1 gap-4 lg:grid-cols-8">
          <div className="col-span-8 lg:col-span-4">
            <Skeleton className="h-6 w-48 mb-2" />
            <Skeleton className="h-4 w-64 mb-4" />
          </div>
          <div className="col-span-8 space-y-4 md:space-y-6 lg:col-span-4">
            <Skeleton className="h-5 w-32" />
            <Skeleton className="h-10 w-full" />
            <Skeleton className="h-5 w-32" />
            <Skeleton className="h-10 w-full" />
            <Skeleton className="h-5 w-32" />
            <Skeleton className="h-10 w-full" />
            <Skeleton className="h-10 w-32" />
          </div>
        </section>
      </div>
    );
  }

  const handleImageChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    setImgError(null);
    const file = e.target.files?.[0];
    if (!file) return;
    if (!/(jpg|png)$/i.test(file.name.split(".").pop() ?? "")) {
      setImgError(VALIDATION_MESSAGES.FILE_TYPE);
      return;
    }
    if (file.size > 2 * 1024 * 1024) {
      setImgError(VALIDATION_MESSAGES.FILE_SIZE);
      return;
    }
    const reader = new FileReader();
    reader.onload = (ev) => {
      setImgPreview(ev.target?.result as string);
      setImgPreviewFile(file);
    };
    reader.readAsDataURL(file);
  };

  const validateName = (name: string, field: "first" | "last") => {
    if (!isAlpha(name)) {
      setNameError((prev) => ({ ...prev, [field]: VALIDATION_MESSAGES.ALPHA_ONLY }));
      return false;
    }
    setNameError((prev) => ({ ...prev, [field]: undefined }));
    return true;
  };

  function validatePassword(pw: string) {
    if (pw.length < 8) return VALIDATION_MESSAGES.PASSWORD_LENGTH;
    if (!/[0-9]/.test(pw)) return VALIDATION_MESSAGES.PASSWORD_NUMBER;
    if (!/[!@#$%^&*()_+\-=[\]{};':"\\|,.<>/?]/.test(pw)) return VALIDATION_MESSAGES.PASSWORD_SPECIAL;
    return "";
  }


  function getInitials(firstName: string, lastName: string) {
    const firstInitial = firstName?.trim()?.[0]?.toUpperCase() || "";
    const lastInitial = lastName?.trim()?.[0]?.toUpperCase() || "";
    return (firstInitial + lastInitial) || "?";
  }
  return (
    <div className="bg-background min-h-screen py-10">
      <div className="max-w-5xl mx-auto px-4 md:px-0">
        <UnsavedChangesBar
          hasChanges={hasChanges}
          loading={loading || isUpdating || isChangingPassword}
          onSave={handleSave}
          onReset={handleReset}
        />
        <section className="mb-12 grid grid-cols-1 gap-4 lg:grid-cols-8">
          <div className="col-span-8 lg:col-span-4">
            <h2 className="mb-1 text-lg font-semibold">{UI_TEXT.BASIC_INFO_TITLE}</h2>
            <p className="text-muted-foreground text-sm">
              {UI_TEXT.BASIC_INFO_DESC}
            </p>
          </div>
          <form className="col-span-8 space-y-4 md:space-y-6 lg:col-span-4">
            <div className="flex flex-col items-center gap-2 w-full mb-2">
              <Avatar className="w-24 h-24 relative">
                {(imgPreview || profileImg) ? (
                  <Image
                    src={imgPreview || profileImg || ''}
                    alt="User"
                    fill
                    className="object-cover rounded-lg"
                    sizes="96px" // 24 x 4 (w-24 = 96px)
                  />
                ) : (
                  <AvatarFallback
                    className="rounded-lg flex items-center justify-center text-lg font-semibold"
                    style={{ backgroundColor: initialBackgroundColor, color: "#fff" }}
                  >
                    {getInitials(firstName ?? "", lastName ?? "")}
                  </AvatarFallback>
                )}
              </Avatar>
              <input
                ref={fileInputRef}
                type="file"
                accept=".jpg,.jpeg,.png"
                className="hidden"
                onChange={handleImageChange}
              />
              <Button
                variant="outline"
                type="button"
                onClick={() => fileInputRef.current?.click()}
                className="mt-2"
              >
                {UI_TEXT.UPLOAD_IMAGE}
              </Button>
              {imgError && <span className="text-red-500 text-xs mt-1">{imgError}</span>}
            </div>
            <div className="space-y-2">
              <Label htmlFor="firstname">First name</Label>
              <Input
                id="firstname"
                value={firstName}
                onChange={e => {
                  setFirstName(e.target.value);
                  validateName(e.target.value, "first");
                }}
                maxLength={50}
                minLength={2}
                autoComplete="off"
                className={nameError.first ? "border-red-500" : ""}
              />
              {nameError.first && <span className="text-red-500 text-xs">{nameError.first}</span>}
            </div>
            <div className="space-y-2">
              <Label htmlFor="lastname">Last name</Label>
              <Input
                id="lastname"
                value={lastName}
                onChange={e => {
                  setLastName(e.target.value);
                  validateName(e.target.value, "last");
                }}
                maxLength={50}
                minLength={2}
                autoComplete="off"
                className={nameError.last ? "border-red-500" : ""}
              />
              {nameError.last && <span className="text-red-500 text-xs">{nameError.last}</span>}
            </div>
          </form>
        </section>
        <Separator className="my-10" />
        <section className="mb-12 grid grid-cols-1 gap-4 lg:grid-cols-8">
          <div className="col-span-8 lg:col-span-4">
            <h2 className="mb-1 text-lg font-semibold">{UI_TEXT.CHANGE_PASSWORD_TITLE}</h2>
            <p className="text-muted-foreground text-sm">
              {UI_TEXT.CHANGE_PASSWORD_DESC}
            </p>
          </div>
          <form className="col-span-8 space-y-4 md:space-y-6 lg:col-span-4">
            <div className="space-y-2">
              <Label htmlFor="current-password">{UI_TEXT.VERIFY_CURRENT}</Label>
              <Input
                id="current-password"
                type="password"
                value={currentPassword}
                onChange={e => setCurrentPassword(e.target.value)}
                autoComplete="current-password"
                className={errors.current ? "border-red-500" : ""}
              />
              {errors.current && <span className="text-red-500 text-xs">{errors.current}</span>}
            </div>
            <div className="space-y-2">
              <Label htmlFor="new-password">{UI_TEXT.NEW_PASSWORD}</Label>
              <Input
                id="new-password"
                type="password"
                value={newPassword}
                onChange={e => setNewPassword(e.target.value)}
                autoComplete="new-password"
                className={errors.new ? "border-red-500" : ""}
              />
              {errors.new && <span className="text-red-500 text-xs">{errors.new}</span>}
            </div>
            <div className="space-y-2">
              <Label htmlFor="confirm-password">{UI_TEXT.CONFIRM_PASSWORD}</Label>
              <Input
                id="confirm-password"
                type="password"
                value={confirmPassword}
                onChange={e => setConfirmPassword(e.target.value)}
                autoComplete="new-password"
                className={errors.confirm ? "border-red-500" : ""}
              />
              {errors.confirm && <span className="text-red-500 text-xs">{errors.confirm}</span>}
            </div>
          </form>
        </section>
      </div>
    </div>
  );
}