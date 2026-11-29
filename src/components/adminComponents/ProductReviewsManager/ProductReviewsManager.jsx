'use client';

import React, { useState, useEffect, useCallback } from 'react';
import {
  FaStar,
  FaRegStar,
  FaPenToSquare,
  FaTrashCan,
  FaPlus,
  FaCheck,
  FaXmark,
  FaArrowsRotate,
  FaEye,
  FaEyeSlash,
  FaComments,
} from 'react-icons/fa6';
import { useToast } from '@/src/context/ToastContext';
import './ProductReviewsManager.scss';

export default function ProductReviewsManager({
  productId,
  ensureAuthToken,
  isRtl = true,
  onStatsChange,
}) {
  const toast = useToast();

  const [loading, setLoading] = useState(true);
  const [reviews, setReviews] = useState([]);
  const [ratingAvg, setRatingAvg] = useState('5.0');
  const [reviewsCount, setReviewsCount] = useState(0);
  const [manualRatingInput, setManualRatingInput] = useState('5.0');
  const [savingRating, setSavingRating] = useState(false);

  // Add New Review Form State
  const [showAddForm, setShowAddForm] = useState(false);
  const [newName, setNewName] = useState('');
  const [newRating, setNewRating] = useState(5);
  const [newComment, setNewComment] = useState('');
  const [addingReview, setAddingReview] = useState(false);

  // Inline Edit Review State
  const [editingId, setEditingId] = useState(null);
  const [editName, setEditName] = useState('');
  const [editRating, setEditRating] = useState(5);
  const [editComment, setEditComment] = useState('');
  const [editApproved, setEditApproved] = useState(true);
  const [savingReviewId, setSavingReviewId] = useState(null);

  // Inline Delete Confirmation State
  const [confirmDeleteId, setConfirmDeleteId] = useState(null);
  const [deletingId, setDeletingId] = useState(null);

  const syncStats = useCallback(
    (stats) => {
      if (!stats) return;
      const avgNum = Number(stats.rating_avg || 0);
      const formatted = avgNum > 0 ? avgNum.toFixed(2) : '5.00';
      setRatingAvg(avgNum > 0 ? avgNum.toFixed(1) : '5.0');
      setManualRatingInput(avgNum > 0 ? String(Number(avgNum.toFixed(2))) : '5');
      setReviewsCount(Number(stats.reviews_count || 0));
      if (typeof onStatsChange === 'function') {
        onStatsChange({
          rating_avg: formatted,
          reviews_count: Number(stats.reviews_count || 0),
        });
      }
    },
    [onStatsChange]
  );

  const fetchReviews = useCallback(async () => {
    if (!productId) return;
    setLoading(true);
    try {
      const token = ensureAuthToken ? await ensureAuthToken() : '';
      const res = await fetch(
        `/api/v1/catalog/products/${encodeURIComponent(productId)}/reviews`,
        {
          headers: token ? { Authorization: `Bearer ${token}` } : {},
          cache: 'no-store',
        }
      );
      const json = await res.json();
      if (res.ok && json?.success) {
        setReviews(Array.isArray(json.data) ? json.data : []);
        if (json.product_stats) {
          syncStats(json.product_stats);
        }
      }
    } catch (err) {
      console.error('Failed to load product reviews in admin:', err);
    } finally {
      setLoading(false);
    }
  }, [productId, ensureAuthToken, syncStats]);

  useEffect(() => {
    fetchReviews();
  }, [fetchReviews]);

  // Smooth scroll if URL has #reviews
  useEffect(() => {
    if (typeof window !== 'undefined' && window.location.hash === '#reviews') {
      const el = document.getElementById('reviews');
      if (el) {
        setTimeout(() => {
          el.scrollIntoView({ behavior: 'smooth', block: 'start' });
        }, 250);
      }
    }
  }, [loading]);

  const handleSaveManualRating = async (recalculate = false) => {
    if (!productId || savingRating) return;

    if (!recalculate) {
      const parsed = Number(manualRatingInput);
      if (!Number.isFinite(parsed) || parsed < 1 || parsed > 5) {
        toast?.warning?.(
          isRtl
            ? 'يرجى إدخال تقييم عام صحيح بين 1.0 و 5.0'
            : 'Please enter a valid rating between 1.0 and 5.0'
        );
        return;
      }
    }

    setSavingRating(true);
    try {
      const token = ensureAuthToken ? await ensureAuthToken() : '';
      const res = await fetch(
        `/api/v1/catalog/products/${encodeURIComponent(productId)}/rating`,
        {
          method: 'PATCH',
          headers: {
            'Content-Type': 'application/json',
            ...(token ? { Authorization: `Bearer ${token}` } : {}),
          },
          body: JSON.stringify(
            recalculate
              ? { recalculate: true }
              : { rating_avg: Number(manualRatingInput) }
          ),
        }
      );
      const json = await res.json();
      if (!res.ok || !json?.success) {
        toast?.error?.(json?.message || (isRtl ? 'تعذر تحديث التقييم العام' : 'Failed to update rating'));
        return;
      }
      if (json.product_stats) syncStats(json.product_stats);
      toast?.success?.(
        recalculate
          ? isRtl
            ? 'تمت إعادة حساب متوسط التقييم تلقائياً من المراجعات'
            : 'Rating recalculated from reviews'
          : isRtl
            ? 'تم حفظ التقييم العام للمنتج بنجاح'
            : 'Product rating updated successfully'
      );
    } catch {
      toast?.error?.(isRtl ? 'خطأ في الاتصال بالخادم' : 'Network error');
    } finally {
      setSavingRating(false);
    }
  };

  const handleAddReview = async (e) => {
    e.preventDefault();
    if (!productId || addingReview) return;

    if (!newName.trim() || newName.trim().length < 2) {
      toast?.warning?.(
        isRtl ? 'يرجى كتابة اسم صاحب التقييم (حرفين على الأقل)' : 'Reviewer name is required'
      );
      return;
    }
    if (!newRating || newRating < 1 || newRating > 5) {
      toast?.warning?.(isRtl ? 'يرجى اختيار عدد النجوم من 1 إلى 5' : 'Select 1 to 5 stars');
      return;
    }
    if (!newComment.trim() || newComment.trim().length < 2) {
      toast?.warning?.(isRtl ? 'يرجى كتابة نص المراجعة' : 'Review comment is required');
      return;
    }

    setAddingReview(true);
    try {
      const token = ensureAuthToken ? await ensureAuthToken() : '';
      const res = await fetch('/api/v1/catalog/admin/reviews', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          ...(token ? { Authorization: `Bearer ${token}` } : {}),
        },
        body: JSON.stringify({
          product_id: productId,
          guest_name: newName.trim(),
          rating: newRating,
          comment: newComment.trim(),
          language: isRtl ? 'ar' : 'en',
          is_approved: true,
        }),
      });
      const json = await res.json();
      if (!res.ok || !json?.success || !json?.data) {
        toast?.error?.(json?.message || (isRtl ? 'فشلت إضافة المراجعة' : 'Failed to add review'));
        return;
      }

      setReviews((prev) => [json.data, ...prev]);
      if (json.product_stats) syncStats(json.product_stats);
      setNewName('');
      setNewRating(5);
      setNewComment('');
      setShowAddForm(false);
      toast?.success?.(isRtl ? 'تمت إضافة المراجعة وتحديث تقييم المنتج' : 'Review added successfully');
    } catch {
      toast?.error?.(isRtl ? 'تعذر الاتصال بالخادم' : 'Server connection failed');
    } finally {
      setAddingReview(false);
    }
  };

  const startEditing = (rev) => {
    setEditingId(rev.id);
    setEditName(rev.guest_name || '');
    setEditRating(Number(rev.rating) || 5);
    setEditComment(rev.comment || '');
    setEditApproved(rev.is_approved !== false);
    setConfirmDeleteId(null);
  };

  const cancelEditing = () => {
    setEditingId(null);
  };

  const handleSaveEdit = async (reviewId) => {
    if (!editName.trim() || editName.trim().length < 2) {
      toast?.warning?.(
        isRtl ? 'اسم صاحب التقييم يجب ألا يقل عن حرفين' : 'Reviewer name must be at least 2 characters'
      );
      return;
    }
    if (!editRating || editRating < 1 || editRating > 5) {
      toast?.warning?.(isRtl ? 'التقييم يجب أن يكون من 1 إلى 5 نجوم' : 'Rating must be 1 to 5 stars');
      return;
    }
    if (!editComment.trim() || editComment.trim().length < 2) {
      toast?.warning?.(isRtl ? 'يرجى كتابة نص المراجعة' : 'Review text cannot be empty');
      return;
    }

    setSavingReviewId(reviewId);
    try {
      const token = ensureAuthToken ? await ensureAuthToken() : '';
      const res = await fetch(`/api/v1/catalog/admin/reviews/${encodeURIComponent(reviewId)}`, {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
          ...(token ? { Authorization: `Bearer ${token}` } : {}),
        },
        body: JSON.stringify({
          guest_name: editName.trim(),
          rating: editRating,
          comment: editComment.trim(),
          is_approved: editApproved,
        }),
      });
      const json = await res.json();
      if (!res.ok || !json?.success || !json?.data) {
        toast?.error?.(json?.message || (isRtl ? 'تعذر حفظ التعديلات' : 'Failed to save review'));
        return;
      }

      setReviews((prev) =>
        prev.map((r) => (String(r.id) === String(reviewId) ? json.data : r))
      );
      if (json.product_stats) syncStats(json.product_stats);
      setEditingId(null);
      toast?.success?.(
        isRtl ? 'تم تعديل التقييم والمراجعة بنجاح' : 'Review updated successfully'
      );
    } catch {
      toast?.error?.(isRtl ? 'تعذر الاتصال بالخادم' : 'Network error');
    } finally {
      setSavingReviewId(null);
    }
  };

  const handleToggleVisibility = async (rev) => {
    setSavingReviewId(rev.id);
    try {
      const token = ensureAuthToken ? await ensureAuthToken() : '';
      const res = await fetch(`/api/v1/catalog/admin/reviews/${encodeURIComponent(rev.id)}`, {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
          ...(token ? { Authorization: `Bearer ${token}` } : {}),
        },
        body: JSON.stringify({
          is_approved: !rev.is_approved,
        }),
      });
      const json = await res.json();
      if (res.ok && json?.success && json?.data) {
        setReviews((prev) =>
          prev.map((r) => (String(r.id) === String(rev.id) ? json.data : r))
        );
        if (json.product_stats) syncStats(json.product_stats);
        toast?.success?.(
          json.data.is_approved
            ? isRtl
              ? 'تم إظهار المراجعة في صفحة المنتج'
              : 'Review is now visible on product page'
            : isRtl
              ? 'تم إخفاء المراجعة من صفحة المنتج'
              : 'Review hidden from product page'
        );
      }
    } catch {
      toast?.error?.(isRtl ? 'تعذر تغيير حالة الظهور' : 'Failed to toggle visibility');
    } finally {
      setSavingReviewId(null);
    }
  };

  const handleDeleteReview = async (reviewId) => {
    setDeletingId(reviewId);
    try {
      const token = ensureAuthToken ? await ensureAuthToken() : '';
      const res = await fetch(`/api/v1/catalog/admin/reviews/${encodeURIComponent(reviewId)}`, {
        method: 'DELETE',
        headers: token ? { Authorization: `Bearer ${token}` } : {},
      });
      const json = await res.json();
      if (!res.ok || !json?.success) {
        toast?.error?.(json?.message || (isRtl ? 'تعذر حذف المراجعة' : 'Failed to delete review'));
        return;
      }

      setReviews((prev) => prev.filter((r) => String(r.id) !== String(reviewId)));
      if (json.product_stats) syncStats(json.product_stats);
      setConfirmDeleteId(null);
      if (String(editingId) === String(reviewId)) setEditingId(null);
      toast?.success?.(isRtl ? 'تم حذف المراجعة وتحديث تقييم المنتج' : 'Review deleted');
    } catch {
      toast?.error?.(isRtl ? 'تعذر الاتصال بالخادم' : 'Network error');
    } finally {
      setDeletingId(null);
    }
  };

  const formatDate = (isoStr) => {
    if (!isoStr) return '';
    try {
      const d = new Date(isoStr);
      if (Number.isNaN(d.getTime())) return '';
      return d.toLocaleDateString(isRtl ? 'ar-EG' : 'en-US', {
        year: 'numeric',
        month: 'short',
        day: 'numeric',
      });
    } catch {
      return '';
    }
  };

  return (
    <div id="reviews" className="form-section-card admin-product-reviews-card">
      <div className="section-header">
        <div className="title-wrap">
          <div className="section-icon" style={{ background: '#fffbeb', color: '#f59e0b' }}>
            <FaStar />
          </div>
          <div>
            <h2>
              {isRtl
                ? 'إدارة تقييمات ومراجعات المنتج (5 نجوم)'
                : 'Product Ratings & Customer Reviews'}
            </h2>
            <p className="section-subtitle">
              {isRtl
                ? 'تعديل التقييم العام للمنتج أو تعديل وحذف وإضافة مراجعات العملاء'
                : 'Edit overall rating or manage individual customer reviews'}
            </p>
          </div>
        </div>

        <button
          type="button"
          className="btn-admin-add-review-toggle"
          onClick={() => setShowAddForm((prev) => !prev)}
        >
          {showAddForm ? <FaXmark size={12} /> : <FaPlus size={12} />}
          <span>
            {showAddForm
              ? isRtl
                ? 'إغلاق النموذج'
                : 'Close'
              : isRtl
                ? 'إضافة مراجعة جديدة'
                : 'Add Review'}
          </span>
        </button>
      </div>

      {/* Top Bar: Overall Rating Summary + Manual Override / Auto-Recalculate */}
      <div className="apr-rating-control-bar">
        <div className="apr-live-score">
          <span className="score-number">{ratingAvg}</span>
          <div className="score-meta">
            <div className="stars-display">
              {[1, 2, 3, 4, 5].map((s) =>
                Number(ratingAvg) >= s - 0.3 ? <FaStar key={s} /> : <FaRegStar key={s} />
              )}
            </div>
            <span>
              {isRtl
                ? `إجمالي المراجعات المسجلة: ${reviewsCount}`
                : `Active Reviews: ${reviewsCount}`}
            </span>
          </div>
        </div>

        <div className="apr-manual-rating-controls">
          <label>
            {isRtl ? 'تعديل التقييم العام (1 - 5):' : 'Overall Rating (1 - 5):'}
          </label>
          <div className="manual-input-group">
            <input
              type="number"
              step="0.1"
              min="1"
              max="5"
              value={manualRatingInput}
              onChange={(e) => setManualRatingInput(e.target.value)}
            />
            <button
              type="button"
              className="btn-save-rating"
              disabled={savingRating}
              onClick={() => handleSaveManualRating(false)}
            >
              <FaCheck size={11} />
              <span>{isRtl ? 'تحديث الريت' : 'Save Rating'}</span>
            </button>
            {reviews.length > 0 && (
              <button
                type="button"
                className="btn-recalc-rating"
                disabled={savingRating}
                onClick={() => handleSaveManualRating(true)}
                title={
                  isRtl
                    ? 'حساب المتوسط الفعلي تلقائياً من مراجعات العملاء النشطة'
                    : 'Auto-calculate from active reviews'
                }
              >
                <FaArrowsRotate size={12} />
                <span>{isRtl ? 'حساب تلقائي' : 'Auto Calc'}</span>
              </button>
            )}
          </div>
        </div>
      </div>

      {/* Collapsible Add Review Form for Admin */}
      {showAddForm && (
        <div className="apr-add-form-box">
          <h4>{isRtl ? 'إضافة تقييم ومراجعة جديدة للمنتج' : 'Add New Product Review'}</h4>
          <div className="apr-form-row">
            <div className="apr-field">
              <label>{isRtl ? 'اسم العميل *' : 'Customer Name *'}</label>
              <input
                type="text"
                placeholder={isRtl ? 'مثال: محمد علي' : 'e.g. Mohamed Ali'}
                value={newName}
                onChange={(e) => setNewName(e.target.value)}
              />
            </div>

            <div className="apr-field">
              <label>{isRtl ? 'التقييم بالنجوم *' : 'Star Rating *'}</label>
              <div className="apr-star-picker">
                {[1, 2, 3, 4, 5].map((s) => (
                  <button
                    key={s}
                    type="button"
                    className={s <= newRating ? 'active' : ''}
                    onClick={() => setNewRating(s)}
                  >
                    {s <= newRating ? <FaStar /> : <FaRegStar />}
                  </button>
                ))}
                <span>({newRating} / 5)</span>
              </div>
            </div>
          </div>

          <div className="apr-field">
            <label>{isRtl ? 'نص المراجعة *' : 'Review Text *'}</label>
            <textarea
              rows={2}
              placeholder={isRtl ? 'اكتب نص المراجعة...' : 'Enter review text...'}
              value={newComment}
              onChange={(e) => setNewComment(e.target.value)}
            />
          </div>

          <div className="apr-add-actions">
            <button
              type="button"
              className="btn-cancel"
              onClick={() => setShowAddForm(false)}
            >
              {isRtl ? 'إلغاء' : 'Cancel'}
            </button>
            <button
              type="button"
              className="btn-submit"
              disabled={addingReview}
              onClick={handleAddReview}
            >
              <FaCheck size={12} />
              <span>
                {addingReview
                  ? isRtl
                    ? 'جاري الحفظ...'
                    : 'Saving...'
                  : isRtl
                    ? 'حفظ المراجعة'
                    : 'Save Review'}
              </span>
            </button>
          </div>
        </div>
      )}

      {/* Reviews List */}
      {loading ? (
        <div className="apr-empty">
          <p>{isRtl ? 'جاري تحميل مراجعات المنتج...' : 'Loading product reviews...'}</p>
        </div>
      ) : reviews.length === 0 ? (
        <div className="apr-empty">
          <FaComments className="empty-ico" />
          <p>
            {isRtl
              ? 'لا توجد مراجعات مسجلة لهذا المنتج حتى الآن.'
              : 'No reviews submitted for this product yet.'}
          </p>
        </div>
      ) : (
        <div className="apr-reviews-list">
          {reviews.map((rev) => {
            const isEditing = String(editingId) === String(rev.id);
            const isConfirmingDel = String(confirmDeleteId) === String(rev.id);

            return (
              <div
                key={rev.id}
                className={`apr-review-item ${!rev.is_approved ? 'is-hidden' : ''}`}
              >
                {isEditing ? (
                  <div className="apr-edit-mode">
                    <div className="apr-form-row">
                      <div className="apr-field">
                        <label>{isRtl ? 'اسم العميل *' : 'Reviewer Name *'}</label>
                        <input
                          type="text"
                          value={editName}
                          onChange={(e) => setEditName(e.target.value)}
                        />
                      </div>

                      <div className="apr-field">
                        <label>{isRtl ? 'التقييم (من 5 نجوم) *' : 'Star Rating *'}</label>
                        <div className="apr-star-picker">
                          {[1, 2, 3, 4, 5].map((s) => (
                            <button
                              key={s}
                              type="button"
                              className={s <= editRating ? 'active' : ''}
                              onClick={() => setEditRating(s)}
                            >
                              {s <= editRating ? <FaStar /> : <FaRegStar />}
                            </button>
                          ))}
                          <span>({editRating} / 5)</span>
                        </div>
                      </div>
                    </div>

                    <div className="apr-field">
                      <label>{isRtl ? 'نص المراجعة *' : 'Review Comment *'}</label>
                      <textarea
                        rows={3}
                        value={editComment}
                        onChange={(e) => setEditComment(e.target.value)}
                      />
                    </div>

                    <div className="apr-edit-footer">
                      <label className="vis-check">
                        <input
                          type="checkbox"
                          checked={editApproved}
                          onChange={(e) => setEditApproved(e.target.checked)}
                        />
                        <span>
                          {isRtl ? 'ظاهر للعملاء في صفحة المنتج' : 'Visible on product page'}
                        </span>
                      </label>

                      <div className="edit-btns">
                        <button
                          type="button"
                          className="btn-cancel"
                          onClick={cancelEditing}
                        >
                          {isRtl ? 'إلغاء' : 'Cancel'}
                        </button>
                        <button
                          type="button"
                          className="btn-save"
                          disabled={savingReviewId === rev.id}
                          onClick={() => handleSaveEdit(rev.id)}
                        >
                          <FaCheck size={12} />
                          <span>
                            {savingReviewId === rev.id
                              ? isRtl
                                ? 'جاري الحفظ...'
                                : 'Saving...'
                              : isRtl
                                ? 'حفظ التعديلات'
                                : 'Save Changes'}
                          </span>
                        </button>
                      </div>
                    </div>
                  </div>
                ) : (
                  <>
                    <div className="apr-item-head">
                      <div className="apr-author-info">
                        <strong>{rev.guest_name}</strong>
                        <div className="apr-stars-badge">
                          {[1, 2, 3, 4, 5].map((s) =>
                            s <= Number(rev.rating) ? <FaStar key={s} /> : <FaRegStar key={s} />
                          )}
                          <span>({rev.rating}/5)</span>
                        </div>
                        <span className={`status-pill ${rev.is_approved ? 'shown' : 'hidden'}`}>
                          {rev.is_approved
                            ? isRtl
                              ? 'معروض بالمتجر'
                              : 'Visible'
                            : isRtl
                              ? 'مخفي'
                              : 'Hidden'}
                        </span>
                        {rev.created_at && (
                          <span className="rev-date">{formatDate(rev.created_at)}</span>
                        )}
                      </div>

                      <div className="apr-item-actions">
                        <button
                          type="button"
                          className="icon-btn"
                          onClick={() => handleToggleVisibility(rev)}
                          disabled={savingReviewId === rev.id}
                          title={
                            rev.is_approved
                              ? isRtl
                                ? 'إخفاء من صفحة المنتج'
                                : 'Hide review'
                              : isRtl
                                ? 'إظهار في صفحة المنتج'
                                : 'Show review'
                          }
                        >
                          {rev.is_approved ? <FaEyeSlash size={13} /> : <FaEye size={13} />}
                        </button>

                        <button
                          type="button"
                          className="icon-btn edit"
                          onClick={() => startEditing(rev)}
                          title={isRtl ? 'تعديل الريت أو الريفيو' : 'Edit rating or review'}
                        >
                          <FaPenToSquare size={13} />
                          <span>{isRtl ? 'تعديل' : 'Edit'}</span>
                        </button>

                        <button
                          type="button"
                          className="icon-btn delete"
                          onClick={() => setConfirmDeleteId(rev.id)}
                          title={isRtl ? 'حذف المراجعة' : 'Delete review'}
                        >
                          <FaTrashCan size={13} />
                        </button>
                      </div>
                    </div>

                    {rev.comment && <p className="apr-comment-text">{rev.comment}</p>}

                    {isConfirmingDel && (
                      <div className="apr-confirm-del-bar">
                        <span>
                          {isRtl
                            ? 'تأكيد حذف هذه المراجعة نهائياً من المنتج؟'
                            : 'Delete this review permanently?'}
                        </span>
                        <div className="del-btns">
                          <button
                            type="button"
                            className="cancel"
                            onClick={() => setConfirmDeleteId(null)}
                          >
                            {isRtl ? 'تراجع' : 'Cancel'}
                          </button>
                          <button
                            type="button"
                            className="confirm"
                            disabled={deletingId === rev.id}
                            onClick={() => handleDeleteReview(rev.id)}
                          >
                            {deletingId === rev.id
                              ? isRtl
                                ? 'جاري الحذف...'
                                : 'Deleting...'
                              : isRtl
                                ? 'تأكيد الحذف'
                                : 'Delete'}
                          </button>
                        </div>
                      </div>
                    )}
                  </>
                )}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
