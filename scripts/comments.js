import { db, auth } from "./firebase.js";
import {
  collection,
  doc,
  addDoc,
  deleteDoc,
  updateDoc,
  query,
  orderBy,
  onSnapshot,
  serverTimestamp,
  arrayUnion,
  arrayRemove,
  increment,
} from "firebase/firestore";
import { onAuthStateChanged } from "firebase/auth";

class CommentsSystem {
  constructor(dayId) {
    this.dayId = dayId;
    this.currentUser = null;
    this.unsubscribe = null;
    this.commentsRef = collection(db, "comments", dayId, "messages");

    // DOM elements
    this.container = document.getElementById("commentsSection");
    this.form = document.getElementById("commentForm");
    this.textarea = document.getElementById("commentInput");
    this.submitBtn = document.getElementById("commentSubmit");
    this.charCount = document.getElementById("charCount");
    this.commentsList = document.getElementById("commentsList");
    this.loginPrompt = document.getElementById("loginPrompt");
    this.loadingState = document.getElementById("commentsLoading");

    this.MAX_LENGTH = 500;

    this.init();
  }

  init() {
    // Listen for auth state changes
    onAuthStateChanged(auth, (user) => {
      this.currentUser = user;
      this.updateUI();
      if (user) {
        this.startListening();
      } else {
        this.stopListening();
      }
    });

    // Setup form listeners
    if (this.textarea) {
      this.textarea.addEventListener("input", () => this.handleInput());
    }

    if (this.form) {
      this.form.addEventListener("submit", (e) => this.handleSubmit(e));
    }
  }

  updateUI() {
    if (!this.container) return;

    if (this.currentUser) {
      if (this.form) this.form.hidden = false;
      if (this.loginPrompt) this.loginPrompt.hidden = true;
    } else {
      if (this.form) this.form.hidden = true;
      if (this.loginPrompt) this.loginPrompt.hidden = false;
      if (this.commentsList) this.commentsList.innerHTML = "";
    }
  }

  handleInput() {
    const text = this.textarea.value;
    const length = text.length;

    // Update character count
    if (this.charCount) {
      this.charCount.textContent = `${length}/${this.MAX_LENGTH}`;
      this.charCount.classList.toggle("over-limit", length > this.MAX_LENGTH);
    }

    // Enable/disable submit button
    if (this.submitBtn) {
      this.submitBtn.disabled = length === 0 || length > this.MAX_LENGTH;
    }
  }

  async handleSubmit(e) {
    e.preventDefault();

    if (!this.currentUser) {
      this.showError("You must be logged in to comment.");
      return;
    }

    const text = this.textarea.value.trim();
    if (!text || text.length > this.MAX_LENGTH) {
      return;
    }

    // Show loading state
    this.submitBtn.disabled = true;
    this.submitBtn.textContent = "Posting...";

    try {
      await addDoc(this.commentsRef, {
        userId: this.currentUser.uid,
        userName: this.currentUser.displayName || "Anonymous",
        userEmail: this.currentUser.email,
        text: text,
        timestamp: serverTimestamp(),
        likes: 0,
        likedBy: [],
      });

      // Clear form
      this.textarea.value = "";
      this.handleInput();
      this.showSuccess("Comment posted!");
    } catch (error) {
      console.error("Error posting comment:", error);
      this.showError("Failed to post comment. Please try again.");
    } finally {
      this.submitBtn.disabled = false;
      this.submitBtn.textContent = "Post Comment";
    }
  }

  startListening() {
    if (this.unsubscribe) return;

    if (this.loadingState) this.loadingState.hidden = false;

    const q = query(this.commentsRef, orderBy("timestamp", "desc"));

    this.unsubscribe = onSnapshot(
      q,
      (snapshot) => {
        if (this.loadingState) this.loadingState.hidden = true;

        const comments = [];
        snapshot.forEach((doc) => {
          comments.push({ id: doc.id, ...doc.data() });
        });

        this.renderComments(comments);
      },
      (error) => {
        console.error("Error listening to comments:", error);
        if (this.loadingState) this.loadingState.hidden = true;
        this.showError("Failed to load comments.");
      }
    );
  }

  stopListening() {
    if (this.unsubscribe) {
      this.unsubscribe();
      this.unsubscribe = null;
    }
  }

  renderComments(comments) {
    if (!this.commentsList) return;

    if (comments.length === 0) {
      this.commentsList.innerHTML = `
        <div class="no-comments">
          <p>No comments yet. Be the first to share your thoughts!</p>
        </div>
      `;
      return;
    }

    this.commentsList.innerHTML = comments
      .map((comment) => this.renderComment(comment))
      .join("");

    // Attach event listeners
    this.attachCommentListeners();
  }

  renderComment(comment) {
    const isOwner = this.currentUser && this.currentUser.uid === comment.userId;
    const hasLiked =
      this.currentUser && comment.likedBy?.includes(this.currentUser.uid);
    const timeAgo = this.formatTimeAgo(comment.timestamp);

    return `
      <div class="comment-item" data-comment-id="${comment.id}">
        <div class="comment-header">
          <span class="comment-author">${this.escapeHtml(comment.userName)}</span>
          <span class="comment-time">${timeAgo}</span>
        </div>
        <div class="comment-body">
          <p>${this.escapeHtml(comment.text)}</p>
        </div>
        <div class="comment-actions">
          <button
            class="btn-like ${hasLiked ? "liked" : ""}"
            data-comment-id="${comment.id}"
            ${!this.currentUser ? "disabled" : ""}
          >
            <span class="like-icon">${hasLiked ? "❤️" : "🤍"}</span>
            <span class="like-count">${comment.likes || 0}</span>
          </button>
          ${
            isOwner
              ? `
            <button
              class="btn-delete"
              data-comment-id="${comment.id}"
              title="Delete comment"
            >
              🗑️ Delete
            </button>
          `
              : ""
          }
        </div>
      </div>
    `;
  }

  attachCommentListeners() {
    // Like buttons
    document.querySelectorAll(".btn-like").forEach((btn) => {
      btn.addEventListener("click", () => {
        const commentId = btn.dataset.commentId;
        this.handleLike(commentId);
      });
    });

    // Delete buttons
    document.querySelectorAll(".btn-delete").forEach((btn) => {
      btn.addEventListener("click", () => {
        const commentId = btn.dataset.commentId;
        this.handleDelete(commentId);
      });
    });
  }

  async handleLike(commentId) {
    if (!this.currentUser) {
      this.showError("You must be logged in to like comments.");
      return;
    }

    const commentRef = doc(this.commentsRef, commentId);

    try {
      // Get current state from DOM
      const btn = document.querySelector(
        `.btn-like[data-comment-id="${commentId}"]`
      );
      const hasLiked = btn?.classList.contains("liked");

      if (hasLiked) {
        // Unlike
        await updateDoc(commentRef, {
          likes: increment(-1),
          likedBy: arrayRemove(this.currentUser.uid),
        });
      } else {
        // Like
        await updateDoc(commentRef, {
          likes: increment(1),
          likedBy: arrayUnion(this.currentUser.uid),
        });
      }
    } catch (error) {
      console.error("Error updating like:", error);
      this.showError("Failed to update like.");
    }
  }

  async handleDelete(commentId) {
    if (!confirm("Are you sure you want to delete this comment?")) {
      return;
    }

    const commentRef = doc(this.commentsRef, commentId);

    try {
      await deleteDoc(commentRef);
      this.showSuccess("Comment deleted.");
    } catch (error) {
      console.error("Error deleting comment:", error);
      this.showError("Failed to delete comment.");
    }
  }

  formatTimeAgo(timestamp) {
    if (!timestamp) return "Just now";

    const date = timestamp.toDate();
    const now = new Date();
    const seconds = Math.floor((now - date) / 1000);

    if (seconds < 60) return "Just now";
    if (seconds < 3600) return `${Math.floor(seconds / 60)}m ago`;
    if (seconds < 86400) return `${Math.floor(seconds / 3600)}h ago`;
    if (seconds < 604800) return `${Math.floor(seconds / 86400)}d ago`;

    return date.toLocaleDateString("en-US", {
      month: "short",
      day: "numeric",
      year: date.getFullYear() !== now.getFullYear() ? "numeric" : undefined,
    });
  }

  escapeHtml(text) {
    const div = document.createElement("div");
    div.textContent = text;
    return div.innerHTML;
  }

  showError(message) {
    this.showToast(message, "error");
  }

  showSuccess(message) {
    this.showToast(message, "success");
  }

  showToast(message, type = "info") {
    // Create toast element
    const toast = document.createElement("div");
    toast.className = `comment-toast comment-toast--${type}`;
    toast.textContent = message;

    // Add to DOM
    document.body.appendChild(toast);

    // Trigger animation
    setTimeout(() => toast.classList.add("show"), 10);

    // Remove after 3 seconds
    setTimeout(() => {
      toast.classList.remove("show");
      setTimeout(() => toast.remove(), 300);
    }, 3000);
  }

  destroy() {
    this.stopListening();
  }
}

// Initialize comments system on day pages
let commentsInstance = null;

function initComments() {
  const body = document.body;
  const pageType = body.dataset.pageType;
  const dayId = body.dataset.dayId;

  if (pageType === "day" && dayId) {
    commentsInstance = new CommentsSystem(dayId);
  }
}

// Auto-initialize when DOM is ready
if (document.readyState === "loading") {
  document.addEventListener("DOMContentLoaded", initComments);
} else {
  initComments();
}

export { CommentsSystem, initComments };
