
import os
import uuid
import random

from datetime import datetime

from django.conf import settings
from django.contrib.auth.models import User
from django.contrib.auth import authenticate
from django.contrib.auth.hashers import make_password
from django.core.mail import send_mail
from django.core.files.storage import default_storage

from rest_framework.views import APIView
from rest_framework.response import Response
from rest_framework.permissions import IsAuthenticated, AllowAny
from rest_framework import status
from rest_framework.parsers import (
    JSONParser,
    FormParser,
    MultiPartParser,
)

from rest_framework_simplejwt.tokens import RefreshToken

from database.mongo import (
    users_collection,
    analytics_collection,
    settings_collection,
)


# =========================================================
# COMMON HELPERS
# =========================================================

def get_mongo_user(user):
    """
    Find the MongoDB profile belonging to the authenticated
    Django user.

    user_id is the primary identifier.
    Username/email are migration fallbacks for older records.
    """

    user_id = str(user.id)

    mongo_user = users_collection.find_one({
        "user_id": user_id
    })

    if not mongo_user:
        mongo_user = users_collection.find_one({
            "username": user.username
        })

    if not mongo_user and user.email:
        mongo_user = users_collection.find_one({
            "email": user.email
        })

    if mongo_user:
        # Migrate older MongoDB records to stable user_id.
        users_collection.update_one(
            {"_id": mongo_user["_id"]},
            {
                "$set": {
                    "user_id": user_id
                }
            }
        )

        mongo_user["user_id"] = user_id

    return mongo_user


def get_avatar_url(request, avatar_path):
    """
    Convert the stored media path into an absolute URL.
    """

    if not avatar_path:
        return ""

    # Already an absolute URL
    if avatar_path.startswith("http://") or avatar_path.startswith("https://"):
        return avatar_path

    try:
        image_url = default_storage.url(avatar_path)

        if image_url.startswith("http://") or image_url.startswith("https://"):
            return image_url

        return request.build_absolute_uri(image_url)

    except Exception:
        media_url = getattr(settings, "MEDIA_URL", "/media/")

        if not media_url.endswith("/"):
            media_url += "/"

        return request.build_absolute_uri(
            media_url + avatar_path.lstrip("/")
        )


def get_or_create_mongo_profile(user):
    """
    Return an existing MongoDB profile or create one.
    """

    mongo_user = get_mongo_user(user)

    if mongo_user:
        return mongo_user

    mongo_user_data = {
        "user_id": str(user.id),
        "username": user.username,
        "email": user.email,
        "password": "",
        "phone": "",
        "avatar": "",
        "role": "user",
        "created_at": datetime.utcnow(),
        "last_login": datetime.utcnow(),
    }

    users_collection.insert_one(mongo_user_data)

    return mongo_user_data


# =========================================================
# REGISTER VIEW
# =========================================================

class RegisterView(APIView):

    permission_classes = [AllowAny]

    def post(self, request):

        username = request.data.get("username")
        email = request.data.get("email")
        password = request.data.get("password")

        # Validation
        if not username or not email or not password:
            return Response({
                "success": False,
                "message": "All fields are required",
            }, status=status.HTTP_400_BAD_REQUEST)

        if User.objects.filter(username=username).exists():
            return Response({
                "success": False,
                "message": "Username already exists",
            }, status=status.HTTP_400_BAD_REQUEST)

        if User.objects.filter(email=email).exists():
            return Response({
                "success": False,
                "message": "Email already exists",
            }, status=status.HTTP_400_BAD_REQUEST)

        # Create Django user
        user = User.objects.create_user(
            username=username,
            email=email,
            password=password,
        )

        # Save MongoDB profile
        mongo_user = {
            "user_id": str(user.id),
            "username": username,
            "email": email,
            "password": make_password(password),
            "phone": "",
            "avatar": "",
            "role": "user",
            "created_at": datetime.utcnow(),
            "last_login": datetime.utcnow(),
        }

        mongo_result = users_collection.insert_one(mongo_user)

        mongo_user_id = str(mongo_result.inserted_id)

        # Default settings
        settings_collection.insert_one({
            "user_id": str(user.id),
            "mongo_user_id": mongo_user_id,
            "username": username,
            "email": email,
            "notifications": True,
            "dark_mode": True,
            "two_factor": False,
            "updated_at": datetime.utcnow(),
        })

        # Analytics entry
        analytics_collection.insert_one({
            "user_id": str(user.id),
            "username": username,
            "email": email,
            "total_interviews": 0,
            "average_score": 0,
            "best_score": 0,
            "completed_interviews": 0,
            "weak_topics": [],
            "strong_topics": [],
            "updated_at": datetime.utcnow(),
        })

        return Response({
            "success": True,
            "message": "User Registered Successfully",
            "user": {
                "name": user.username,
                "email": user.email,
                "avatar": "",
            },
        }, status=status.HTTP_201_CREATED)


# =========================================================
# LOGIN VIEW
# =========================================================

class LoginView(APIView):

    permission_classes = [AllowAny]

    def post(self, request):

        username = request.data.get("username")
        password = request.data.get("password")

        if not username or not password:
            return Response({
                "success": False,
                "message": "Username and Password required",
            }, status=status.HTTP_400_BAD_REQUEST)

        user = authenticate(
            username=username,
            password=password,
        )

        if user is None:
            return Response({
                "success": False,
                "message": "Invalid Credentials",
            }, status=status.HTTP_400_BAD_REQUEST)

        # Update last login in MongoDB.
        # Keep the existing avatar untouched.
        mongo_user = get_mongo_user(user)

        if mongo_user:
            users_collection.update_one(
                {"user_id": str(user.id)},
                {
                    "$set": {
                        "last_login": datetime.utcnow(),
                        "username": user.username,
                        "email": user.email,
                    }
                },
            )

        # Generate JWT tokens
        refresh = RefreshToken.for_user(user)

        avatar = mongo_user.get("avatar", "") if mongo_user else ""

        return Response({
            "success": True,
            "message": "Login Successful",
            "access": str(refresh.access_token),
            "refresh": str(refresh),
            "user": {
                "name": user.username,
                "email": user.email,
                "avatar": get_avatar_url(request, avatar),
            },
        }, status=status.HTTP_200_OK)


# =========================================================
# SEND OTP VIEW
# =========================================================

class SendOTPView(APIView):

    authentication_classes = []
    permission_classes = [AllowAny]

    def post(self, request):

        email = request.data.get("email")

        if not email:
            return Response({
                "success": False,
                "message": "Email is required",
            }, status=status.HTTP_400_BAD_REQUEST)

        user = User.objects.filter(email=email).first()

        if not user:
            return Response({
                "success": False,
                "message": "Email not registered",
            }, status=status.HTTP_404_NOT_FOUND)

        otp = str(random.randint(100000, 999999))

        request.session["otp"] = otp
        request.session["email"] = email

        try:
            send_mail(
                subject="AI Interview OTP",
                message=f"Your OTP is {otp}",
                from_email=settings.EMAIL_HOST_USER,
                recipient_list=[email],
                fail_silently=False,
            )

            return Response({
                "success": True,
                "message": "OTP sent successfully",
            }, status=status.HTTP_200_OK)

        except Exception as e:
            print("OTP EMAIL ERROR:", str(e))

            return Response({
                "success": False,
                "message": str(e),
            }, status=status.HTTP_500_INTERNAL_SERVER_ERROR)


# =========================================================
# VERIFY OTP VIEW
# =========================================================

class VerifyOTPView(APIView):

    authentication_classes = []
    permission_classes = [AllowAny]

    def post(self, request):

        entered_otp = request.data.get("otp")
        entered_email = request.data.get("email")

        saved_otp = request.session.get("otp")
        saved_email = request.session.get("email")

        if (
            entered_otp
            and entered_email
            and entered_otp == saved_otp
            and entered_email == saved_email
        ):

            # Clear OTP after successful verification.
            request.session.pop("otp", None)
            request.session.pop("email", None)

            return Response({
                "success": True,
                "message": "OTP Verified Successfully",
            }, status=status.HTTP_200_OK)

        return Response({
            "success": False,
            "message": "Invalid OTP",
        }, status=status.HTTP_400_BAD_REQUEST)


# =========================================================
# PROFILE VIEW
# =========================================================

class ProfileView(APIView):

    permission_classes = [IsAuthenticated]

    parser_classes = [
        JSONParser,
        FormParser,
        MultiPartParser,
    ]

    # =====================================================
    # GET PROFILE
    # =====================================================

    def get(self, request):

        try:
            user = request.user

            mongo_user = get_or_create_mongo_profile(user)

            name = mongo_user.get(
                "username",
                user.username,
            )

            email = mongo_user.get(
                "email",
                user.email,
            )

            avatar = mongo_user.get("avatar", "")

            role = mongo_user.get("role", "user")

            response_data = {
                "success": True,
                "name": name,
                "email": email,
                "phone": mongo_user.get("phone", ""),
                "avatar": get_avatar_url(request, avatar),
                "role": role,
            }

            return Response(
                response_data,
                status=status.HTTP_200_OK,
            )

        except Exception as e:
            print("PROFILE GET ERROR:", str(e))

            return Response({
                "success": False,
                "message": "Failed to fetch user profile",
            }, status=status.HTTP_500_INTERNAL_SERVER_ERROR)

    # =====================================================
    # UPDATE PROFILE
    # =====================================================

    def put(self, request):

        new_avatar_path = None

        try:
            user = request.user

            old_username = user.username

            mongo_user = get_or_create_mongo_profile(user)

            # Get form data
            name = request.data.get("name", user.username)
            email = request.data.get("email", user.email)
            phone = request.data.get(
                "phone",
                mongo_user.get("phone", ""),
            )

            name = str(name).strip()
            email = str(email).strip()

            if not name or not email:
                return Response({
                    "success": False,
                    "message": "Name and email are required",
                }, status=status.HTTP_400_BAD_REQUEST)

            # Check username uniqueness
            if User.objects.filter(username=name).exclude(
                id=user.id
            ).exists():

                return Response({
                    "success": False,
                    "message": "Username already exists",
                }, status=status.HTTP_400_BAD_REQUEST)

            # Check email uniqueness
            if User.objects.filter(email=email).exclude(
                id=user.id
            ).exists():

                return Response({
                    "success": False,
                    "message": "Email already exists",
                }, status=status.HTTP_400_BAD_REQUEST)

            old_avatar_path = mongo_user.get("avatar", "")

            # -------------------------------------------------
            # ACTUAL IMAGE FILE UPLOAD
            # -------------------------------------------------

            image_file = request.FILES.get("avatar")

            if image_file:

                allowed_extensions = [
                    ".jpg",
                    ".jpeg",
                    ".png",
                    ".webp",
                ]

                extension = os.path.splitext(
                    image_file.name
                )[1].lower()

                if extension not in allowed_extensions:
                    return Response({
                        "success": False,
                        "message": "Only JPG, JPEG, PNG and WEBP images are allowed",
                    }, status=status.HTTP_400_BAD_REQUEST)

                if image_file.size > 5 * 1024 * 1024:
                    return Response({
                        "success": False,
                        "message": "Image size must be less than 5 MB",
                    }, status=status.HTTP_400_BAD_REQUEST)

                if not image_file.content_type.startswith("image/"):
                    return Response({
                        "success": False,
                        "message": "Invalid image file",
                    }, status=status.HTTP_400_BAD_REQUEST)

                # Unique filename for every user and upload.
                filename = (
                    f"profile_images/user_{user.id}_"
                    f"{uuid.uuid4().hex}{extension}"
                )

                # Store actual file in Django media storage.
                new_avatar_path = default_storage.save(
                    filename,
                    image_file,
                )

            # -------------------------------------------------
            # UPDATE DJANGO USER
            # -------------------------------------------------

            user.username = name
            user.email = email
            user.save()

            # -------------------------------------------------
            # UPDATE MONGODB PROFILE
            # -------------------------------------------------

            update_data = {
                "user_id": str(user.id),
                "username": name,
                "email": email,
                "phone": phone,
                "updated_at": datetime.utcnow(),
            }

            # Only change avatar if a new image was uploaded.
            # Existing picture is preserved otherwise.
            if new_avatar_path:
                update_data["avatar"] = new_avatar_path

            users_collection.update_one(
                {"user_id": str(user.id)},
                {
                    "$set": update_data,
                },
                upsert=True,
            )

            # -------------------------------------------------
            # UPDATE SETTINGS
            # -------------------------------------------------

            settings_collection.update_one(
                {
                    "$or": [
                        {"user_id": str(user.id)},
                        {"username": old_username},
                    ]
                },
                {
                    "$set": {
                        "user_id": str(user.id),
                        "username": name,
                        "email": email,
                        "updated_at": datetime.utcnow(),
                    }
                },
                upsert=True,
            )

            # -------------------------------------------------
            # UPDATE ANALYTICS
            # -------------------------------------------------

            analytics_collection.update_one(
                {
                    "$or": [
                        {"user_id": str(user.id)},
                        {"username": old_username},
                    ]
                },
                {
                    "$set": {
                        "user_id": str(user.id),
                        "username": name,
                        "email": email,
                        "updated_at": datetime.utcnow(),
                    }
                },
                upsert=True,
            )

            # -------------------------------------------------
            # DELETE OLD IMAGE AFTER SUCCESSFUL UPDATE
            # -------------------------------------------------

            if (
                new_avatar_path
                and old_avatar_path
                and old_avatar_path != new_avatar_path
                and not old_avatar_path.startswith("http")
            ):
                try:
                    default_storage.delete(old_avatar_path)
                except Exception as delete_error:
                    print("OLD IMAGE DELETE ERROR:", str(delete_error))

            # -------------------------------------------------
            # RESPONSE
            # -------------------------------------------------

            return Response({
                "success": True,
                "message": "Profile updated successfully",
                "name": name,
                "email": email,
                "phone": phone,
                "avatar": get_avatar_url(
                    request,
                    new_avatar_path or old_avatar_path,
                ),
                "role": mongo_user.get("role", "user"),
            }, status=status.HTTP_200_OK)

        except Exception as e:

            print("PROFILE UPDATE ERROR:", str(e))

            # Remove newly uploaded file if database update failed.
            if new_avatar_path:
                try:
                    default_storage.delete(new_avatar_path)
                except Exception:
                    pass

            return Response({
                "success": False,
                "message": "Profile update failed",
                "error": str(e),
            }, status=status.HTTP_500_INTERNAL_SERVER_ERROR)


# =========================================================
# SETTINGS VIEW
# =========================================================

class SettingsView(APIView):

    permission_classes = [IsAuthenticated]

    # =====================================================
    # GET SETTINGS
    # =====================================================

    def get(self, request):

        user = request.user

        settings_data = settings_collection.find_one({
            "$or": [
                {"user_id": str(user.id)},
                {"username": user.username},
            ]
        })

        if not settings_data:

            return Response({
                "success": False,
                "message": "Settings not found",
            }, status=status.HTTP_404_NOT_FOUND)

        return Response({
            "success": True,
            "notifications": settings_data.get("notifications", True),
            "two_factor": settings_data.get("two_factor", False),
            "dark_mode": settings_data.get("dark_mode", True),
        })

    # =====================================================
    # UPDATE SETTINGS
    # =====================================================

    def put(self, request):

        user = request.user

        notifications = request.data.get("notifications")
        two_factor = request.data.get("two_factor")
        dark_mode = request.data.get("dark_mode")

        update_data = {
            "user_id": str(user.id),
            "username": user.username,
            "email": user.email,
            "updated_at": datetime.utcnow(),
        }

        if notifications is not None:
            update_data["notifications"] = notifications

        if two_factor is not None:
            update_data["two_factor"] = two_factor

        if dark_mode is not None:
            update_data["dark_mode"] = dark_mode

        settings_collection.update_one(
            {
                "$or": [
                    {"user_id": str(user.id)},
                    {"username": user.username},
                ]
            },
            {
                "$set": update_data,
            },
            upsert=True,
        )

        return Response({
            "success": True,
            "message": "Settings Updated Successfully",
            "notifications": update_data.get("notifications"),
            "two_factor": update_data.get("two_factor"),
            "dark_mode": update_data.get("dark_mode"),
        })


# =========================================================
# CHANGE PASSWORD VIEW
# =========================================================

class ChangePasswordView(APIView):

    permission_classes = [IsAuthenticated]

    def put(self, request):

        user = request.user

        current_password = request.data.get("current_password")
        new_password = request.data.get("new_password")

        # Validation
        if not current_password or not new_password:

            return Response({
                "success": False,
                "message": "All fields are required",
            }, status=status.HTTP_400_BAD_REQUEST)

        if len(new_password) < 8:

            return Response({
                "success": False,
                "message": "New password must contain at least 8 characters",
            }, status=status.HTTP_400_BAD_REQUEST)

        # Check current password
        if not user.check_password(current_password):

            return Response({
                "success": False,
                "message": "Current Password Incorrect",
            }, status=status.HTTP_400_BAD_REQUEST)

        # Update Django password
        user.set_password(new_password)
        user.save()

        # Update MongoDB password
        users_collection.update_one(
            {"user_id": str(user.id)},
            {
                "$set": {
                    "password": make_password(new_password),
                }
            },
        )

        return Response({
            "success": True,
            "message": "Password Updated Successfully",
        }, status=status.HTTP_200_OK)
