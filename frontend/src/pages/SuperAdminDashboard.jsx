import React, { useState, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import {
  Building2,
  Users,
  Flame,
  Plus,
  Edit2,
  Shield,
  Trash2,
  X,
  Check,
  XCircle,
  Gavel,
  Mail,
  CreditCard,
  MessageSquare,
  ExternalLink,
  Eye,
  Phone,
  Calendar,
  Sparkles,
  CheckCircle2,
  Clock,
  Send,
  AlertCircle,
} from "lucide-react";
import AdminLayout from "../components/layout/AdminLayout";
import api from "../api/api";

export default function SuperAdminDashboard() {
  const navigate = useNavigate();
  const [activeTab, setActiveTab] = useState("organizations"); // "organizations" | "forms" | "pricing"

  // -------------------------------------------------------------
  // Organizations State
  // -------------------------------------------------------------
  const [organizations, setOrganizations] = useState([]);
  const [loadingOrgs, setLoadingOrgs] = useState(true);
  const [showOrgModal, setShowOrgModal] = useState(false);
  const [editingOrg, setEditingOrg] = useState(null);
  const [showAdminsModal, setShowAdminsModal] = useState(false);
  const [selectedOrg, setSelectedOrg] = useState(null);
  const [admins, setAdmins] = useState([]);

  const [orgForm, setOrgForm] = useState({
    organization_name: "",
    contact_person: "",
    contact_mobile: "",
    logo_url: "",
    plan_type: "FREE_TRIAL",
    plan_expiry_date: "",
    max_auctions_allowed: 1,
  });

  const [adminForm, setAdminForm] = useState({
    name: "",
    mobile: "",
    email: "",
  });

  // -------------------------------------------------------------
  // Contact Submissions State
  // -------------------------------------------------------------
  const [submissions, setSubmissions] = useState([]);
  const [loadingSubmissions, setLoadingSubmissions] = useState(false);
  const [submissionsFilter, setSubmissionsFilter] = useState("ALL");
  const [selectedSubmission, setSelectedSubmission] = useState(null);
  const [adminNoteInput, setAdminNoteInput] = useState("");
  const [savingNote, setSavingNote] = useState(false);

  // -------------------------------------------------------------
  // Pricing Plans State
  // -------------------------------------------------------------
  const [pricingPlans, setPricingPlans] = useState([]);
  const [loadingPlans, setLoadingPlans] = useState(false);
  const [showPlanModal, setShowPlanModal] = useState(false);
  const [editingPlan, setEditingPlan] = useState(null);
  const [planForm, setPlanForm] = useState({
    name: "",
    teams: 6,
    price: 2499,
    price_unit: "/ auction",
    period: "One-time per auction",
    badge: "",
    tagline: "",
    features: [
      "Live player bidding engine",
      "Public live-screen link",
      "YouTube live overlay",
      "Instant roster export",
    ],
    button_text: "Choose this plan",
    is_featured: false,
    is_active: true,
    plan_order: 1,
  });

  // -------------------------------------------------------------
  // Fetch Functions
  // -------------------------------------------------------------
  const fetchOrganizations = async () => {
    try {
      setLoadingOrgs(true);
      const res = await api.get("/organizations");
      setOrganizations(res.data);
    } catch (error) {
      console.error("Failed to fetch organizations", error);
    } finally {
      setLoadingOrgs(false);
    }
  };

  const fetchContactSubmissions = async () => {
    try {
      setLoadingSubmissions(true);
      const res = await api.get("/super-admin/contact-submissions");
      setSubmissions(res.data);
    } catch (error) {
      console.error("Failed to fetch contact submissions", error);
    } finally {
      setLoadingSubmissions(false);
    }
  };

  const fetchPricingPlans = async () => {
    try {
      setLoadingPlans(true);
      const res = await api.get("/super-admin/pricing-plans");
      setPricingPlans(res.data);
    } catch (error) {
      console.error("Failed to fetch pricing plans", error);
    } finally {
      setLoadingPlans(false);
    }
  };

  useEffect(() => {
    fetchOrganizations();
    fetchContactSubmissions();
    fetchPricingPlans();
  }, []);

  // -------------------------------------------------------------
  // Organizations Handlers
  // -------------------------------------------------------------
  const handleCreateOrUpdateOrg = async (e) => {
    e.preventDefault();
    try {
      if (editingOrg) {
        await api.put(`/organizations/${editingOrg.id}`, orgForm);
      } else {
        await api.post("/organizations", orgForm);
      }
      setShowOrgModal(false);
      setEditingOrg(null);
      setOrgForm({
        organization_name: "",
        contact_person: "",
        contact_mobile: "",
        logo_url: "",
        plan_type: "FREE_TRIAL",
        plan_expiry_date: "",
        max_auctions_allowed: 1,
      });
      fetchOrganizations();
    } catch (error) {
      console.error("Failed to save organization", error);
      alert(error.response?.data?.message || "Failed to save organization");
    }
  };

  const handleToggleStatus = async (org) => {
    if (
      !window.confirm(
        `Are you sure you want to ${
          org.status === "ACTIVE" ? "deactivate" : "activate"
        } this organization?`
      )
    )
      return;
    try {
      await api.patch(`/organizations/${org.id}/status`, {
        status: org.status === "ACTIVE" ? "INACTIVE" : "ACTIVE",
      });
      fetchOrganizations();
    } catch (error) {
      console.error("Failed to update status", error);
    }
  };

  const openEditOrgModal = (org) => {
    setEditingOrg(org);
    setOrgForm({
      organization_name: org.organization_name || "",
      contact_person: org.contact_person || "",
      contact_mobile: org.contact_mobile || "",
      logo_url: org.logo_url || "",
      plan_type: org.plan_type || "FREE_TRIAL",
      plan_expiry_date: org.plan_expiry_date ? org.plan_expiry_date.split("T")[0] : "",
      max_auctions_allowed: org.max_auctions_allowed || 1,
    });
    setShowOrgModal(true);
  };

  const openAdminsModal = async (org) => {
    setSelectedOrg(org);
    setShowAdminsModal(true);
    fetchAdmins(org.id);
  };

  const fetchAdmins = async (orgId) => {
    try {
      const res = await api.get(`/super-admin/organization/${orgId}/admins`);
      setAdmins(res.data);
    } catch (error) {
      console.error("Failed to fetch admins", error);
    }
  };

  const handleAssignAdmin = async (e) => {
    e.preventDefault();
    try {
      await api.post("/super-admin/auction-admin", {
        ...adminForm,
        organization_id: selectedOrg.id,
      });
      setAdminForm({ name: "", mobile: "", email: "" });
      fetchAdmins(selectedOrg.id);
    } catch (error) {
      console.error("Failed to assign admin", error);
      alert(error.response?.data?.message || "Failed to assign admin");
    }
  };

  const handleRemoveAdmin = async (userId) => {
    if (!window.confirm("Are you sure you want to remove this admin?")) return;
    try {
      await api.delete(`/super-admin/auction-admin/${selectedOrg.id}/${userId}`);
      fetchAdmins(selectedOrg.id);
    } catch (error) {
      console.error("Failed to remove admin", error);
    }
  };

  // -------------------------------------------------------------
  // Contact Submissions Handlers
  // -------------------------------------------------------------
  const handleUpdateSubmissionStatus = async (id, status) => {
    try {
      await api.patch(`/super-admin/contact-submissions/${id}`, { status });
      setSubmissions((prev) =>
        prev.map((s) => (s.id === id ? { ...s, status } : s))
      );
      if (selectedSubmission && selectedSubmission.id === id) {
        setSelectedSubmission((prev) => ({ ...prev, status }));
      }
    } catch (error) {
      console.error("Failed to update submission status", error);
    }
  };

  const handleSaveAdminNote = async () => {
    if (!selectedSubmission) return;
    try {
      setSavingNote(true);
      await api.patch(`/super-admin/contact-submissions/${selectedSubmission.id}`, {
        admin_notes: adminNoteInput,
      });
      setSubmissions((prev) =>
        prev.map((s) =>
          s.id === selectedSubmission.id ? { ...s, admin_notes: adminNoteInput } : s
        )
      );
      setSelectedSubmission((prev) => ({ ...prev, admin_notes: adminNoteInput }));
      alert("Note saved successfully!");
    } catch (error) {
      console.error("Failed to save note", error);
    } finally {
      setSavingNote(false);
    }
  };

  const handleDeleteSubmission = async (id) => {
    if (!window.confirm("Are you sure you want to delete this submission?")) return;
    try {
      await api.delete(`/super-admin/contact-submissions/${id}`);
      setSubmissions((prev) => prev.filter((s) => s.id !== id));
      if (selectedSubmission?.id === id) setSelectedSubmission(null);
    } catch (error) {
      console.error("Failed to delete submission", error);
    }
  };

  const openSubmissionDetails = (submission) => {
    setSelectedSubmission(submission);
    setAdminNoteInput(submission.admin_notes || "");
  };

  // -------------------------------------------------------------
  // Pricing Plans Handlers
  // -------------------------------------------------------------
  const openCreatePlanModal = () => {
    setEditingPlan(null);
    setPlanForm({
      name: "",
      teams: 6,
      price: 2499,
      price_unit: "/ auction",
      period: "One-time per auction",
      badge: "",
      tagline: "",
      features: [
        "Live player bidding engine",
        "Public live-screen link",
        "YouTube live overlay",
        "Instant roster export",
      ],
      button_text: "Choose this plan",
      is_featured: false,
      is_active: true,
      plan_order: (pricingPlans.length + 1),
    });
    setShowPlanModal(true);
  };

  const openEditPlanModal = (plan) => {
    setEditingPlan(plan);
    let featuresList = [];
    if (Array.isArray(plan.features)) {
      featuresList = plan.features;
    } else if (typeof plan.features === "string") {
      try {
        featuresList = JSON.parse(plan.features);
      } catch (_) {
        featuresList = [];
      }
    }
    setPlanForm({
      name: plan.name || "",
      teams: plan.teams ?? 6,
      price: plan.price ?? 0,
      price_unit: plan.price_unit || "/ auction",
      period: plan.period || "One-time per auction",
      badge: plan.badge || "",
      tagline: plan.tagline || "",
      features: featuresList,
      button_text: plan.button_text || "Choose this plan",
      is_featured: Boolean(plan.is_featured),
      is_active: Boolean(plan.is_active),
      plan_order: plan.plan_order ?? 1,
    });
    setShowPlanModal(true);
  };

  const handleSavePlan = async (e) => {
    e.preventDefault();
    try {
      const payload = {
        ...planForm,
        teams: Number(planForm.teams),
        price: planForm.price === "" || planForm.price === null ? null : Number(planForm.price),
        plan_order: Number(planForm.plan_order),
      };

      if (editingPlan) {
        await api.put(`/super-admin/pricing-plans/${editingPlan.id}`, payload);
      } else {
        await api.post("/super-admin/pricing-plans", payload);
      }
      setShowPlanModal(false);
      setEditingPlan(null);
      fetchPricingPlans();
    } catch (error) {
      console.error("Failed to save pricing plan", error);
      alert(error.response?.data?.message || "Failed to save pricing plan");
    }
  };

  const handleDeletePlan = async (id) => {
    if (!window.confirm("Are you sure you want to delete this pricing plan?")) return;
    try {
      await api.delete(`/super-admin/pricing-plans/${id}`);
      fetchPricingPlans();
    } catch (error) {
      console.error("Failed to delete plan", error);
      alert("Failed to delete pricing plan");
    }
  };

  // -------------------------------------------------------------
  // Counts & Filtered lists
  // -------------------------------------------------------------
  const activeOrgs = organizations.filter((o) => o.status === "ACTIVE").length;
  const totalOrgs = organizations.length;

  const newSubmissionsCount = submissions.filter((s) => s.status === "NEW").length;
  const filteredSubmissions = submissions.filter((s) => {
    if (submissionsFilter === "ALL") return true;
    return s.status === submissionsFilter;
  });

  return (
    <AdminLayout
      title="Super Admin Dashboard"
      subtitle="Manage organizations, client inquiries, and landing page pricing"
      active="Overview"
    >
      <div className="min-h-screen overflow-x-hidden bg-slate-50 p-4 sm:p-6 lg:p-8 font-sans text-slate-800">
        <div className="mx-auto max-w-7xl space-y-6">

          {/* Top Tab Bar */}
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 pb-3">
            <div className="flex items-center gap-2">
              <button
                onClick={() => setActiveTab("organizations")}
                className={`inline-flex items-center gap-2 rounded-xl px-4 py-2.5 text-sm font-extrabold transition-all ${
                  activeTab === "organizations"
                    ? "bg-blue-600 text-white shadow-sm"
                    : "bg-white text-slate-600 hover:bg-slate-100 hover:text-slate-900 border border-slate-200"
                }`}
              >
                <Building2 className="h-4 w-4" />
                Organizations
                <span
                  className={`ml-1 rounded-full px-2 py-0.5 text-xs ${
                    activeTab === "organizations"
                      ? "bg-blue-700 text-white"
                      : "bg-slate-100 text-slate-600"
                  }`}
                >
                  {totalOrgs}
                </span>
              </button>

              <button
                onClick={() => setActiveTab("forms")}
                className={`inline-flex items-center gap-2 rounded-xl px-4 py-2.5 text-sm font-extrabold transition-all relative ${
                  activeTab === "forms"
                    ? "bg-[#e5215f] text-white shadow-sm"
                    : "bg-white text-slate-600 hover:bg-slate-100 hover:text-slate-900 border border-slate-200"
                }`}
              >
                <Mail className="h-4 w-4" />
                Contact Inquiries
                {newSubmissionsCount > 0 && (
                  <span className="flex h-5 items-center justify-center rounded-full bg-rose-600 px-2 text-[11px] font-black text-white animate-pulse">
                    {newSubmissionsCount} NEW
                  </span>
                )}
                {newSubmissionsCount === 0 && (
                  <span
                    className={`ml-1 rounded-full px-2 py-0.5 text-xs ${
                      activeTab === "forms"
                        ? "bg-rose-700 text-white"
                        : "bg-slate-100 text-slate-600"
                    }`}
                  >
                    {submissions.length}
                  </span>
                )}
              </button>

              <button
                onClick={() => setActiveTab("pricing")}
                className={`inline-flex items-center gap-2 rounded-xl px-4 py-2.5 text-sm font-extrabold transition-all ${
                  activeTab === "pricing"
                    ? "bg-[#8cc63e] text-slate-900 shadow-sm"
                    : "bg-white text-slate-600 hover:bg-slate-100 hover:text-slate-900 border border-slate-200"
                }`}
              >
                <CreditCard className="h-4 w-4" />
                Landing Pricing Cards
                <span
                  className={`ml-1 rounded-full px-2 py-0.5 text-xs ${
                    activeTab === "pricing"
                      ? "bg-[#7ab034] text-slate-950 font-bold"
                      : "bg-slate-100 text-slate-600"
                  }`}
                >
                  {pricingPlans.length}
                </span>
              </button>
            </div>
          </div>

          {/* ========================================================= */}
          {/* TAB 1: ORGANIZATIONS                                      */}
          {/* ========================================================= */}
          {activeTab === "organizations" && (
            <div className="space-y-6">
              {/* Metric Cards Grid */}
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3 sm:gap-6">
                <StatCard
                  label="Total Organizations"
                  value={loadingOrgs ? "..." : totalOrgs}
                  icon={<Building2 className="h-5 w-5 text-slate-500" />}
                />
                <StatCard
                  label="Active Organizations"
                  value={loadingOrgs ? "..." : activeOrgs}
                  icon={<Flame className="h-5 w-5 text-green-600" />}
                  highlight
                />
              </div>

              {/* Organizations List */}
              <div className="rounded-2xl border border-slate-200 bg-white shadow-xs overflow-hidden">
                <div className="flex flex-col gap-3 border-b border-slate-100 p-5 sm:flex-row sm:items-center sm:justify-between sm:p-6">
                  <div className="flex items-center gap-2">
                    <Building2 className="h-5 w-5 text-blue-600" />
                    <h2 className="text-lg font-black uppercase tracking-tight text-slate-900 sm:text-xl">
                      Organizations
                    </h2>
                  </div>
                  <button
                    onClick={() => {
                      setEditingOrg(null);
                      setOrgForm({
                        organization_name: "",
                        contact_person: "",
                        contact_mobile: "",
                        logo_url: "",
                        plan_type: "FREE_TRIAL",
                        plan_expiry_date: "",
                        max_auctions_allowed: 1,
                      });
                      setShowOrgModal(true);
                    }}
                    className="flex w-full items-center justify-center gap-2 whitespace-nowrap rounded-xl bg-blue-600 px-4 py-2.5 text-sm font-bold text-white transition-colors hover:bg-blue-700 sm:w-auto sm:justify-start sm:py-2"
                  >
                    <Plus className="h-4 w-4 shrink-0" />
                    New Organization
                  </button>
                </div>

                <div className="overflow-x-auto">
                  <table className="w-full text-left text-sm text-slate-600">
                    <thead className="bg-slate-50/50 text-xs uppercase tracking-wider text-slate-500">
                      <tr>
                        <th className="whitespace-nowrap px-6 py-4 font-bold">Organization</th>
                        <th className="whitespace-nowrap px-6 py-4 font-bold">Contact</th>
                        <th className="whitespace-nowrap px-6 py-4 font-bold">Plan</th>
                        <th className="whitespace-nowrap px-6 py-4 font-bold">Status</th>
                        <th className="whitespace-nowrap px-6 py-4 font-bold text-right">Actions</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {loadingOrgs ? (
                        <tr>
                          <td colSpan="5" className="p-6 text-center text-slate-500">
                            Loading organizations...
                          </td>
                        </tr>
                      ) : organizations.length === 0 ? (
                        <tr>
                          <td colSpan="5" className="p-6 text-center text-slate-500">
                            No organizations found.
                          </td>
                        </tr>
                      ) : (
                        organizations.map((org) => (
                          <tr key={org.id} className="transition-colors hover:bg-slate-50/50">
                            <td className="whitespace-nowrap px-6 py-4">
                              <div className="font-bold text-slate-900">
                                {org.organization_name}
                              </div>
                              <div className="text-xs text-slate-500">ID: {org.id}</div>
                            </td>
                            <td className="whitespace-nowrap px-6 py-4">
                              <div className="font-medium text-slate-900">
                                {org.contact_person || "N/A"}
                              </div>
                              <div className="text-xs text-slate-500">
                                {org.contact_mobile || "N/A"}
                              </div>
                            </td>
                            <td className="whitespace-nowrap px-6 py-4">
                              <span className="inline-flex rounded-md bg-slate-100 px-2.5 py-1 text-xs font-bold text-slate-700">
                                {org.plan_type}
                              </span>
                            </td>
                            <td className="whitespace-nowrap px-6 py-4">
                              {org.status === "ACTIVE" ? (
                                <span className="inline-flex items-center gap-1 rounded-full bg-green-50 px-2.5 py-1 text-xs font-bold text-green-700 ring-1 ring-green-600/20 ring-inset">
                                  <Check className="h-3 w-3" /> Active
                                </span>
                              ) : (
                                <span className="inline-flex items-center gap-1 rounded-full bg-red-50 px-2.5 py-1 text-xs font-bold text-red-700 ring-1 ring-red-600/20 ring-inset">
                                  <XCircle className="h-3 w-3" /> Inactive
                                </span>
                              )}
                            </td>
                            <td className="whitespace-nowrap px-6 py-4 text-right">
                              <div className="flex items-center justify-end gap-2">
                                <button
                                  onClick={() =>
                                    navigate(`/admin/organizations/${org.id}/auctions`)
                                  }
                                  className="rounded-lg p-2 text-slate-400 hover:bg-purple-50 hover:text-purple-600"
                                  title="View Auctions"
                                >
                                  <Gavel className="h-4 w-4" />
                                </button>
                                <button
                                  onClick={() => openAdminsModal(org)}
                                  className="rounded-lg p-2 text-slate-400 hover:bg-blue-50 hover:text-blue-600"
                                  title="Manage Admins"
                                >
                                  <Shield className="h-4 w-4" />
                                </button>
                                <button
                                  onClick={() => openEditOrgModal(org)}
                                  className="rounded-lg p-2 text-slate-400 hover:bg-slate-100 hover:text-slate-900"
                                  title="Edit Organization"
                                >
                                  <Edit2 className="h-4 w-4" />
                                </button>
                                <button
                                  onClick={() => handleToggleStatus(org)}
                                  className={`rounded-lg p-2 ${
                                    org.status === "ACTIVE"
                                      ? "text-slate-400 hover:bg-red-50 hover:text-red-600"
                                      : "text-slate-400 hover:bg-green-50 hover:text-green-600"
                                  }`}
                                  title={org.status === "ACTIVE" ? "Deactivate" : "Activate"}
                                >
                                  {org.status === "ACTIVE" ? (
                                    <XCircle className="h-4 w-4" />
                                  ) : (
                                    <Check className="h-4 w-4" />
                                  )}
                                </button>
                              </div>
                            </td>
                          </tr>
                        ))
                      )}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
          )}

          {/* ========================================================= */}
          {/* TAB 2: CONTACT INQUIRIES / FORM SUBMISSIONS               */}
          {/* ========================================================= */}
          {activeTab === "forms" && (
            <div className="space-y-6">
              {/* Metric Cards Grid */}
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4 sm:gap-6">
                <StatCard
                  label="Total Inquiries"
                  value={loadingSubmissions ? "..." : submissions.length}
                  icon={<Mail className="h-5 w-5 text-slate-500" />}
                />
                <StatCard
                  label="New & Uncontacted"
                  value={loadingSubmissions ? "..." : newSubmissionsCount}
                  icon={<AlertCircle className="h-5 w-5 text-rose-600" />}
                  alert={newSubmissionsCount > 0}
                />
                <StatCard
                  label="In Contact / Discussion"
                  value={
                    loadingSubmissions
                      ? "..."
                      : submissions.filter((s) => s.status === "CONTACTED").length
                  }
                  icon={<Clock className="h-5 w-5 text-amber-600" />}
                />
                <StatCard
                  label="Resolved / Converted"
                  value={
                    loadingSubmissions
                      ? "..."
                      : submissions.filter((s) => s.status === "RESOLVED").length
                  }
                  icon={<CheckCircle2 className="h-5 w-5 text-green-600" />}
                  highlight
                />
              </div>

              {/* Submissions Table Box */}
              <div className="rounded-2xl border border-slate-200 bg-white shadow-xs overflow-hidden">
                <div className="flex flex-col gap-3 border-b border-slate-100 p-5 sm:flex-row sm:items-center sm:justify-between sm:p-6">
                  <div className="flex items-center gap-2">
                    <MessageSquare className="h-5 w-5 text-[#e5215f]" />
                    <h2 className="text-lg font-black uppercase tracking-tight text-slate-900 sm:text-xl">
                      Landing Page Inquiries
                    </h2>
                  </div>

                  {/* Filter tabs */}
                  <div className="flex items-center gap-1.5 rounded-xl bg-slate-100 p-1 text-xs font-bold text-slate-600">
                    {["ALL", "NEW", "CONTACTED", "RESOLVED"].map((status) => (
                      <button
                        key={status}
                        onClick={() => setSubmissionsFilter(status)}
                        className={`rounded-lg px-3 py-1.5 transition-all ${
                          submissionsFilter === status
                            ? "bg-white text-slate-900 shadow-xs"
                            : "hover:text-slate-900"
                        }`}
                      >
                        {status}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="overflow-x-auto">
                  <table className="w-full text-left text-sm text-slate-600">
                    <thead className="bg-slate-50/50 text-xs uppercase tracking-wider text-slate-500">
                      <tr>
                        <th className="whitespace-nowrap px-6 py-4 font-bold">Date</th>
                        <th className="whitespace-nowrap px-6 py-4 font-bold">Tournament</th>
                        <th className="whitespace-nowrap px-6 py-4 font-bold">Organizer</th>
                        <th className="whitespace-nowrap px-6 py-4 font-bold">Selected Plan</th>
                        <th className="whitespace-nowrap px-6 py-4 font-bold">Status</th>
                        <th className="whitespace-nowrap px-6 py-4 font-bold text-right">Actions</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {loadingSubmissions ? (
                        <tr>
                          <td colSpan="6" className="p-6 text-center text-slate-500">
                            Loading inquiries...
                          </td>
                        </tr>
                      ) : filteredSubmissions.length === 0 ? (
                        <tr>
                          <td colSpan="6" className="p-6 text-center text-slate-500">
                            No contact inquiries found under this filter.
                          </td>
                        </tr>
                      ) : (
                        filteredSubmissions.map((sub) => {
                          const dateObj = new Date(sub.created_at);
                          const dateStr = !isNaN(dateObj.getTime())
                            ? dateObj.toLocaleDateString("en-IN", {
                                day: "numeric",
                                month: "short",
                                hour: "2-digit",
                                minute: "2-digit",
                              })
                            : "N/A";

                          return (
                            <tr key={sub.id} className="transition-colors hover:bg-slate-50/50">
                              <td className="whitespace-nowrap px-6 py-4 text-xs font-semibold text-slate-500">
                                {dateStr}
                              </td>
                              <td className="whitespace-nowrap px-6 py-4 font-bold text-slate-900">
                                {sub.tournament_name}
                              </td>
                              <td className="whitespace-nowrap px-6 py-4">
                                <div className="font-semibold text-slate-900">{sub.full_name}</div>
                                <div className="flex items-center gap-2 text-xs text-slate-500 mt-0.5">
                                  {sub.email && (
                                    <a
                                      href={`mailto:${sub.email}`}
                                      className="hover:text-blue-600 hover:underline"
                                    >
                                      {sub.email}
                                    </a>
                                  )}
                                  {sub.phone && (
                                    <>
                                      <span>•</span>
                                      <a
                                        href={`https://wa.me/${sub.phone.replace(/\D/g, "")}`}
                                        target="_blank"
                                        rel="noreferrer"
                                        className="text-emerald-600 hover:underline font-medium"
                                      >
                                        WhatsApp: {sub.phone}
                                      </a>
                                    </>
                                  )}
                                </div>
                              </td>
                              <td className="whitespace-nowrap px-6 py-4">
                                {sub.selected_plan ? (
                                  <span className="inline-flex rounded-md bg-purple-50 px-2.5 py-1 text-xs font-bold text-purple-700 ring-1 ring-purple-600/20">
                                    {sub.selected_plan}
                                  </span>
                                ) : (
                                  <span className="text-xs text-slate-400">General Inquiry</span>
                                )}
                              </td>
                              <td className="whitespace-nowrap px-6 py-4">
                                <select
                                  value={sub.status}
                                  onChange={(e) =>
                                    handleUpdateSubmissionStatus(sub.id, e.target.value)
                                  }
                                  className={`rounded-lg px-2.5 py-1 text-xs font-black uppercase tracking-wider focus:outline-none cursor-pointer border ${
                                    sub.status === "NEW"
                                      ? "bg-rose-50 text-rose-700 border-rose-200"
                                      : sub.status === "CONTACTED"
                                      ? "bg-amber-50 text-amber-700 border-amber-200"
                                      : sub.status === "RESOLVED"
                                      ? "bg-emerald-50 text-emerald-700 border-emerald-200"
                                      : "bg-slate-100 text-slate-700 border-slate-200"
                                  }`}
                                >
                                  <option value="NEW">NEW</option>
                                  <option value="CONTACTED">CONTACTED</option>
                                  <option value="RESOLVED">RESOLVED</option>
                                  <option value="ARCHIVED">ARCHIVED</option>
                                </select>
                              </td>
                              <td className="whitespace-nowrap px-6 py-4 text-right">
                                <div className="flex items-center justify-end gap-2">
                                  <button
                                    onClick={() => openSubmissionDetails(sub)}
                                    className="rounded-lg p-2 text-slate-400 hover:bg-blue-50 hover:text-blue-600"
                                    title="View Full Message & Notes"
                                  >
                                    <Eye className="h-4 w-4" />
                                  </button>
                                  <button
                                    onClick={() => handleDeleteSubmission(sub.id)}
                                    className="rounded-lg p-2 text-slate-400 hover:bg-rose-50 hover:text-rose-600"
                                    title="Delete Inquiry"
                                  >
                                    <Trash2 className="h-4 w-4" />
                                  </button>
                                </div>
                              </td>
                            </tr>
                          );
                        })
                      )}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
          )}

          {/* ========================================================= */}
          {/* TAB 3: LANDING PRICING CARDS                              */}
          {/* ========================================================= */}
          {activeTab === "pricing" && (
            <div className="space-y-6">
              {/* Header & Add Button */}
              <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                <div>
                  <h2 className="text-xl font-black uppercase tracking-tight text-slate-900">
                    Landing Page Pricing Plans
                  </h2>
                  <p className="text-sm font-medium text-slate-500">
                    Customize the 3 pricing tiers displayed on the public landing page. Clicking on
                    a plan automatically redirects the client to the inquiry contact form.
                  </p>
                </div>
                <button
                  onClick={openCreatePlanModal}
                  className="flex items-center justify-center gap-2 rounded-xl bg-[#8cc63e] px-4 py-2.5 text-sm font-extrabold text-slate-950 shadow-sm transition-transform hover:scale-[1.02] hover:bg-[#9ad84a]"
                >
                  <Plus className="h-4 w-4" />
                  Add New Plan
                </button>
              </div>

              {/* Plans Grid */}
              <div className="grid grid-cols-1 gap-6 md:grid-cols-2 lg:grid-cols-3">
                {loadingPlans ? (
                  <div className="col-span-full py-12 text-center text-slate-500">
                    Loading pricing plans...
                  </div>
                ) : pricingPlans.length === 0 ? (
                  <div className="col-span-full py-12 text-center text-slate-500">
                    No pricing plans created yet. Click "Add New Plan" to create one.
                  </div>
                ) : (
                  pricingPlans.map((plan) => {
                    let feats = [];
                    if (Array.isArray(plan.features)) feats = plan.features;
                    else if (typeof plan.features === "string") {
                      try {
                        feats = JSON.parse(plan.features);
                      } catch (_) {
                        feats = [];
                      }
                    }

                    const isFree =
                      plan.price === 0 || plan.price === "0" || plan.price === null;
                    const isFeatured = Boolean(plan.is_featured);

                    return (
                      <div
                        key={plan.id}
                        className={`relative flex flex-col justify-between rounded-3xl border p-6 transition-all shadow-sm ${
                          isFeatured
                            ? "border-pink-300 bg-linear-to-b from-pink-50/50 to-white ring-2 ring-pink-500/20"
                            : "border-slate-200 bg-white"
                        }`}
                      >
                        {/* Top controls: Order & Badges */}
                        <div className="flex items-center justify-between gap-2 mb-4">
                          <div className="flex items-center gap-2">
                            <span className="rounded-full bg-slate-100 px-2.5 py-0.5 text-xs font-black text-slate-600">
                              #{plan.plan_order}
                            </span>
                            {plan.badge && (
                              <span
                                className={`rounded-full px-2.5 py-0.5 text-[10px] font-black uppercase tracking-wider ${
                                  isFeatured
                                    ? "bg-[#e5215f] text-white"
                                    : "bg-emerald-100 text-emerald-800"
                                }`}
                              >
                                {plan.badge}
                              </span>
                            )}
                          </div>

                          <div className="flex items-center gap-1">
                            <span
                              className={`rounded-full px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider ${
                                plan.is_active
                                  ? "bg-green-100 text-green-700"
                                  : "bg-slate-200 text-slate-600"
                              }`}
                            >
                              {plan.is_active ? "Active" : "Hidden"}
                            </span>
                          </div>
                        </div>

                        {/* Title & Tagline */}
                        <div>
                          <h3 className="text-2xl font-black text-slate-900">
                            {plan.name || `${plan.teams} Teams`}
                          </h3>
                          <p className="mt-1 text-xs text-slate-500 min-h-[2rem]">
                            {plan.tagline || `${plan.teams} Teams package for live auction.`}
                          </p>

                          {/* Price */}
                          <div className="mt-4 border-t border-slate-100 pt-4">
                            <div className="flex items-baseline gap-1">
                              {isFree ? (
                                <span className="text-3xl font-black text-emerald-700">
                                  Free
                                </span>
                              ) : (
                                <>
                                  <span className="text-3xl font-black text-slate-900">
                                    ₹{Number(plan.price).toLocaleString("en-IN")}
                                  </span>
                                  <span className="text-xs font-bold text-slate-500">
                                    {plan.price_unit || "/ auction"}
                                  </span>
                                </>
                              )}
                            </div>
                            <p className="mt-0.5 text-[11px] font-medium text-slate-400">
                              {plan.period || "One-time per auction"}
                            </p>
                          </div>

                          {/* Features */}
                          <div className="mt-5 space-y-2">
                            {feats.map((feat, idx) => (
                              <div
                                key={idx}
                                className="flex items-start gap-2 text-xs font-semibold text-slate-700"
                              >
                                <Check className="h-4 w-4 shrink-0 text-emerald-600 mt-0.5" />
                                <span>{feat}</span>
                              </div>
                            ))}
                          </div>
                        </div>

                        {/* Button and Admin actions */}
                        <div className="mt-6 border-t border-slate-100 pt-4">
                          <div
                            className={`w-full rounded-xl py-2 text-center text-xs font-extrabold transition-all cursor-default select-none mb-3 ${
                              isFeatured
                                ? "bg-[#e5215f] text-white"
                                : isFree
                                ? "bg-[#8cc63e] text-slate-950"
                                : "border-2 border-slate-900 text-slate-900"
                            }`}
                          >
                            {plan.button_text || "Choose this plan"}
                          </div>

                          <div className="flex items-center justify-between gap-2 pt-1">
                            <button
                              onClick={() => openEditPlanModal(plan)}
                              className="flex items-center gap-1.5 rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-bold text-slate-700 hover:bg-slate-50"
                            >
                              <Edit2 className="h-3.5 w-3.5 text-blue-600" />
                              Edit Plan
                            </button>
                            <button
                              onClick={() => handleDeletePlan(plan.id)}
                              className="flex items-center gap-1.5 rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-bold text-rose-600 hover:bg-rose-50"
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                              Delete
                            </button>
                          </div>
                        </div>
                      </div>
                    );
                  })
                )}
              </div>
            </div>
          )}

        </div>
      </div>

      {/* ========================================================= */}
      {/* MODAL 1: Create / Edit Organization                       */}
      {/* ========================================================= */}
      {showOrgModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4 backdrop-blur-sm">
          <div className="w-full max-w-md rounded-2xl bg-white p-6 shadow-xl max-h-[90vh] overflow-y-auto">
            <div className="mb-6 flex items-center justify-between">
              <h3 className="text-lg font-black uppercase text-slate-900">
                {editingOrg ? "Edit Organization" : "New Organization"}
              </h3>
              <button
                onClick={() => setShowOrgModal(false)}
                className="rounded-lg p-2 hover:bg-slate-100"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <form onSubmit={handleCreateOrUpdateOrg} className="space-y-4">
              <div>
                <label className="mb-1 block text-sm font-bold text-slate-700">
                  Organization Name
                </label>
                <input
                  type="text"
                  required
                  value={orgForm.organization_name}
                  onChange={(e) =>
                    setOrgForm({ ...orgForm, organization_name: e.target.value })
                  }
                  className="w-full rounded-xl border border-slate-200 p-3 text-sm focus:border-blue-500 focus:outline-none focus:ring-1 focus:ring-blue-500"
                />
              </div>

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div>
                  <label className="mb-1 block text-sm font-bold text-slate-700">
                    Contact Person
                  </label>
                  <input
                    type="text"
                    value={orgForm.contact_person}
                    onChange={(e) =>
                      setOrgForm({ ...orgForm, contact_person: e.target.value })
                    }
                    className="w-full rounded-xl border border-slate-200 p-3 text-sm focus:border-blue-500 focus:outline-none focus:ring-1 focus:ring-blue-500"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-sm font-bold text-slate-700">
                    Contact Mobile
                  </label>
                  <input
                    type="text"
                    value={orgForm.contact_mobile}
                    onChange={(e) =>
                      setOrgForm({ ...orgForm, contact_mobile: e.target.value })
                    }
                    className="w-full rounded-xl border border-slate-200 p-3 text-sm focus:border-blue-500 focus:outline-none focus:ring-1 focus:ring-blue-500"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div>
                  <label className="mb-1 block text-sm font-bold text-slate-700">Plan Type</label>
                  <select
                    value={orgForm.plan_type}
                    onChange={(e) =>
                      setOrgForm({ ...orgForm, plan_type: e.target.value })
                    }
                    className="w-full rounded-xl border border-slate-200 p-3 text-sm focus:border-blue-500 focus:outline-none focus:ring-1 focus:ring-blue-500"
                  >
                    <option value="FREE_TRIAL">Free Trial</option>
                    <option value="BASIC">Basic</option>
                    <option value="PRO">Pro</option>
                    <option value="ENTERPRISE">Enterprise</option>
                  </select>
                </div>
                <div>
                  <label className="mb-1 block text-sm font-bold text-slate-700">
                    Max Auctions
                  </label>
                  <input
                    type="number"
                    min="1"
                    value={orgForm.max_auctions_allowed}
                    onChange={(e) =>
                      setOrgForm({
                        ...orgForm,
                        max_auctions_allowed: e.target.value,
                      })
                    }
                    className="w-full rounded-xl border border-slate-200 p-3 text-sm focus:border-blue-500 focus:outline-none focus:ring-1 focus:ring-blue-500"
                  />
                </div>
              </div>

              <button
                type="submit"
                className="w-full rounded-xl bg-blue-600 py-3 text-sm font-bold text-white transition-colors hover:bg-blue-700"
              >
                {editingOrg ? "Save Changes" : "Create Organization"}
              </button>
            </form>
          </div>
        </div>
      )}

      {/* ========================================================= */}
      {/* MODAL 2: Manage Organization Admins                       */}
      {/* ========================================================= */}
      {showAdminsModal && selectedOrg && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4 backdrop-blur-sm">
          <div className="w-full max-w-2xl rounded-2xl bg-white p-6 shadow-xl max-h-[90vh] overflow-y-auto">
            <div className="mb-6 flex items-center justify-between">
              <h3 className="text-lg font-black uppercase text-slate-900">
                Manage Admins: {selectedOrg.organization_name}
              </h3>
              <button
                onClick={() => setShowAdminsModal(false)}
                className="rounded-lg p-2 hover:bg-slate-100"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="mb-8 rounded-xl border border-slate-200 bg-slate-50 p-4">
              <h4 className="mb-4 text-sm font-bold uppercase text-slate-700">
                Assign New Admin
              </h4>
              <form
                onSubmit={handleAssignAdmin}
                className="flex flex-wrap items-end gap-3 sm:flex-nowrap"
              >
                <div className="w-full sm:flex-1">
                  <label className="mb-1 block text-xs font-bold text-slate-500">Name</label>
                  <input
                    type="text"
                    required
                    value={adminForm.name}
                    onChange={(e) =>
                      setAdminForm({ ...adminForm, name: e.target.value })
                    }
                    className="w-full rounded-lg border border-slate-200 p-2.5 text-sm"
                  />
                </div>
                <div className="w-full sm:flex-1">
                  <label className="mb-1 block text-xs font-bold text-slate-500">
                    Mobile (Username)
                  </label>
                  <input
                    type="text"
                    required
                    value={adminForm.mobile}
                    onChange={(e) =>
                      setAdminForm({ ...adminForm, mobile: e.target.value })
                    }
                    className="w-full rounded-lg border border-slate-200 p-2.5 text-sm"
                  />
                </div>
                <button
                  type="submit"
                  className="w-full rounded-lg bg-green-600 px-4 py-2.5 text-sm font-bold text-white hover:bg-green-700 sm:w-auto"
                >
                  Assign Admin
                </button>
              </form>
            </div>

            <div>
              <h4 className="mb-4 text-sm font-bold uppercase text-slate-700">Current Admins</h4>
              <div className="max-h-[300px] overflow-y-auto overflow-x-auto rounded-xl border border-slate-200">
                <table className="w-full text-left text-sm text-slate-600">
                  <thead className="sticky top-0 bg-slate-50 text-xs uppercase tracking-wider text-slate-500">
                    <tr>
                      <th className="whitespace-nowrap px-4 py-3 font-bold">Name</th>
                      <th className="whitespace-nowrap px-4 py-3 font-bold">Mobile</th>
                      <th className="whitespace-nowrap px-4 py-3 font-bold text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {admins.length === 0 ? (
                      <tr>
                        <td colSpan="3" className="p-4 text-center text-slate-500">
                          No admins assigned.
                        </td>
                      </tr>
                    ) : (
                      admins.map((admin) => (
                        <tr key={admin.id} className="hover:bg-slate-50/50">
                          <td className="whitespace-nowrap px-4 py-3 font-medium text-slate-900">
                            {admin.name}
                          </td>
                          <td className="whitespace-nowrap px-4 py-3">{admin.mobile}</td>
                          <td className="whitespace-nowrap px-4 py-3 text-right">
                            <button
                              onClick={() => handleRemoveAdmin(admin.id)}
                              className="rounded-lg p-1.5 text-slate-400 hover:bg-red-50 hover:text-red-600"
                              title="Remove Admin"
                            >
                              <Trash2 className="h-4 w-4" />
                            </button>
                          </td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ========================================================= */}
      {/* MODAL 3: View Contact Submission Details                  */}
      {/* ========================================================= */}
      {selectedSubmission && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4 backdrop-blur-sm">
          <div className="w-full max-w-xl rounded-2xl bg-white p-6 shadow-xl max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between border-b border-slate-100 pb-4">
              <div>
                <span className="text-xs font-bold uppercase tracking-wider text-[#e5215f]">
                  Contact Form Submission
                </span>
                <h3 className="text-lg font-black text-slate-900">
                  {selectedSubmission.tournament_name}
                </h3>
              </div>
              <button
                onClick={() => setSelectedSubmission(null)}
                className="rounded-lg p-2 hover:bg-slate-100"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="mt-4 space-y-4">
              {/* Organizer details */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 rounded-xl bg-slate-50 p-4">
                <div>
                  <span className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
                    Organizer
                  </span>
                  <p className="text-sm font-bold text-slate-900">
                    {selectedSubmission.full_name}
                  </p>
                </div>
                <div>
                  <span className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
                    Plan Interested In
                  </span>
                  <p className="text-sm font-bold text-purple-700">
                    {selectedSubmission.selected_plan || "General Inquiry"}
                  </p>
                </div>
                <div>
                  <span className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
                    Email Address
                  </span>
                  <p className="text-sm font-medium text-slate-800">
                    <a
                      href={`mailto:${selectedSubmission.email}`}
                      className="text-blue-600 hover:underline"
                    >
                      {selectedSubmission.email}
                    </a>
                  </p>
                </div>
                <div>
                  <span className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
                    Mobile / WhatsApp
                  </span>
                  <p className="text-sm font-medium text-slate-800">
                    {selectedSubmission.phone ? (
                      <a
                        href={`https://wa.me/${selectedSubmission.phone.replace(/\D/g, "")}`}
                        target="_blank"
                        rel="noreferrer"
                        className="text-emerald-600 hover:underline font-semibold"
                      >
                        {selectedSubmission.phone} ↗
                      </a>
                    ) : (
                      "Not provided"
                    )}
                  </p>
                </div>
              </div>

              {/* Message */}
              <div>
                <span className="text-[11px] font-bold uppercase tracking-wider text-slate-500">
                  Inquiry Message
                </span>
                <div className="mt-1.5 rounded-xl border border-slate-200 bg-white p-4 text-sm leading-relaxed text-slate-800 whitespace-pre-wrap">
                  {selectedSubmission.message}
                </div>
              </div>

              {/* Status Selector */}
              <div>
                <span className="text-[11px] font-bold uppercase tracking-wider text-slate-500">
                  Update Lead Status
                </span>
                <div className="mt-1 flex flex-wrap gap-2">
                  {["NEW", "CONTACTED", "RESOLVED", "ARCHIVED"].map((st) => (
                    <button
                      key={st}
                      onClick={() => handleUpdateSubmissionStatus(selectedSubmission.id, st)}
                      className={`rounded-lg px-3 py-1.5 text-xs font-bold transition-all ${
                        selectedSubmission.status === st
                          ? "bg-slate-900 text-white"
                          : "border border-slate-200 bg-white text-slate-700 hover:bg-slate-50"
                      }`}
                    >
                      {st}
                    </button>
                  ))}
                </div>
              </div>

              {/* Admin Internal Notes */}
              <div>
                <span className="text-[11px] font-bold uppercase tracking-wider text-slate-500">
                  Admin Follow-up Notes
                </span>
                <textarea
                  rows="3"
                  value={adminNoteInput}
                  onChange={(e) => setAdminNoteInput(e.target.value)}
                  placeholder="e.g. Spoke to organizer on phone. Requested proposal for 10 teams on Dec 15th."
                  className="mt-1 w-full rounded-xl border border-slate-200 p-3 text-sm focus:border-blue-500 focus:outline-none focus:ring-1 focus:ring-blue-500"
                />
                <button
                  type="button"
                  onClick={handleSaveAdminNote}
                  disabled={savingNote}
                  className="mt-2 rounded-xl bg-blue-600 px-4 py-2 text-xs font-bold text-white hover:bg-blue-700 disabled:opacity-50"
                >
                  {savingNote ? "Saving..." : "Save Notes"}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ========================================================= */}
      {/* MODAL 4: Create / Edit Pricing Plan                       */}
      {/* ========================================================= */}
      {showPlanModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4 backdrop-blur-sm">
          <div className="w-full max-w-xl rounded-2xl bg-white p-6 shadow-xl max-h-[90vh] overflow-y-auto">
            <div className="mb-6 flex items-center justify-between border-b border-slate-100 pb-4">
              <h3 className="text-lg font-black uppercase text-slate-900">
                {editingPlan ? "Edit Pricing Plan" : "Create New Pricing Plan"}
              </h3>
              <button
                onClick={() => setShowPlanModal(false)}
                className="rounded-lg p-2 hover:bg-slate-100"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <form onSubmit={handleSavePlan} className="space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="mb-1 block text-xs font-bold text-slate-700">
                    Plan Display Title (e.g. 6 Teams / Starter)
                  </label>
                  <input
                    type="text"
                    required
                    placeholder="e.g. 6 Teams"
                    value={planForm.name}
                    onChange={(e) => setPlanForm({ ...planForm, name: e.target.value })}
                    className="w-full rounded-xl border border-slate-200 p-2.5 text-sm focus:border-blue-500 focus:outline-none"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-bold text-slate-700">
                    Teams Allowed
                  </label>
                  <input
                    type="number"
                    required
                    min="1"
                    value={planForm.teams}
                    onChange={(e) => setPlanForm({ ...planForm, teams: e.target.value })}
                    className="w-full rounded-xl border border-slate-200 p-2.5 text-sm focus:border-blue-500 focus:outline-none"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <div>
                  <label className="mb-1 block text-xs font-bold text-slate-700">
                    Price (₹) <span className="text-slate-400 font-normal">(0 for Free)</span>
                  </label>
                  <input
                    type="number"
                    min="0"
                    placeholder="0"
                    value={planForm.price}
                    onChange={(e) => setPlanForm({ ...planForm, price: e.target.value })}
                    className="w-full rounded-xl border border-slate-200 p-2.5 text-sm focus:border-blue-500 focus:outline-none"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-bold text-slate-700">Price Unit</label>
                  <input
                    type="text"
                    placeholder="/ auction"
                    value={planForm.price_unit}
                    onChange={(e) => setPlanForm({ ...planForm, price_unit: e.target.value })}
                    className="w-full rounded-xl border border-slate-200 p-2.5 text-sm focus:border-blue-500 focus:outline-none"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-bold text-slate-700">
                    Billing Period Note
                  </label>
                  <input
                    type="text"
                    placeholder="One-time per auction"
                    value={planForm.period}
                    onChange={(e) => setPlanForm({ ...planForm, period: e.target.value })}
                    className="w-full rounded-xl border border-slate-200 p-2.5 text-sm focus:border-blue-500 focus:outline-none"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="mb-1 block text-xs font-bold text-slate-700">
                    Badge Pill Text (optional)
                  </label>
                  <input
                    type="text"
                    placeholder="e.g. MOST POPULAR, STARTER"
                    value={planForm.badge}
                    onChange={(e) => setPlanForm({ ...planForm, badge: e.target.value })}
                    className="w-full rounded-xl border border-slate-200 p-2.5 text-sm focus:border-blue-500 focus:outline-none"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-bold text-slate-700">
                    Button CTA Text
                  </label>
                  <input
                    type="text"
                    placeholder="e.g. Choose this plan / Start for free"
                    value={planForm.button_text}
                    onChange={(e) =>
                      setPlanForm({ ...planForm, button_text: e.target.value })
                    }
                    className="w-full rounded-xl border border-slate-200 p-2.5 text-sm focus:border-blue-500 focus:outline-none"
                  />
                </div>
              </div>

              <div>
                <label className="mb-1 block text-xs font-bold text-slate-700">
                  Tagline / Subtitle
                </label>
                <input
                  type="text"
                  placeholder="e.g. Ideal for club and league auctions."
                  value={planForm.tagline}
                  onChange={(e) => setPlanForm({ ...planForm, tagline: e.target.value })}
                  className="w-full rounded-xl border border-slate-200 p-2.5 text-sm focus:border-blue-500 focus:outline-none"
                />
              </div>

              {/* Dynamic Feature Bullets */}
              <div>
                <div className="flex items-center justify-between mb-1.5">
                  <label className="block text-xs font-bold text-slate-700">
                    Features List (Bullet Points)
                  </label>
                  <button
                    type="button"
                    onClick={() =>
                      setPlanForm({
                        ...planForm,
                        features: [...planForm.features, ""],
                      })
                    }
                    className="text-xs font-bold text-blue-600 hover:underline"
                  >
                    + Add Feature Bullet
                  </button>
                </div>
                <div className="space-y-2">
                  {planForm.features.map((feat, idx) => (
                    <div key={idx} className="flex items-center gap-2">
                      <input
                        type="text"
                        value={feat}
                        onChange={(e) => {
                          const updated = [...planForm.features];
                          updated[idx] = e.target.value;
                          setPlanForm({ ...planForm, features: updated });
                        }}
                        placeholder={`Feature #${idx + 1}`}
                        className="flex-1 rounded-xl border border-slate-200 p-2 text-sm focus:border-blue-500 focus:outline-none"
                      />
                      <button
                        type="button"
                        onClick={() => {
                          const updated = planForm.features.filter((_, i) => i !== idx);
                          setPlanForm({ ...planForm, features: updated });
                        }}
                        className="rounded-lg p-2 text-slate-400 hover:bg-rose-50 hover:text-rose-600"
                        title="Remove bullet"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </div>
                  ))}
                </div>
              </div>

              {/* Order & Toggles */}
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 pt-2 border-t border-slate-100">
                <div>
                  <label className="mb-1 block text-xs font-bold text-slate-700">
                    Display Order
                  </label>
                  <input
                    type="number"
                    min="1"
                    value={planForm.plan_order}
                    onChange={(e) =>
                      setPlanForm({ ...planForm, plan_order: e.target.value })
                    }
                    className="w-full rounded-xl border border-slate-200 p-2.5 text-sm"
                  />
                </div>

                <div className="flex items-center gap-2 pt-6">
                  <input
                    type="checkbox"
                    id="is_featured"
                    checked={planForm.is_featured}
                    onChange={(e) =>
                      setPlanForm({ ...planForm, is_featured: e.target.checked })
                    }
                    className="h-4 w-4 rounded text-[#e5215f] focus:ring-[#e5215f]"
                  />
                  <label htmlFor="is_featured" className="text-xs font-bold text-slate-800 cursor-pointer">
                    Highlight as Featured (Pink Card)
                  </label>
                </div>

                <div className="flex items-center gap-2 pt-6">
                  <input
                    type="checkbox"
                    id="is_active"
                    checked={planForm.is_active}
                    onChange={(e) =>
                      setPlanForm({ ...planForm, is_active: e.target.checked })
                    }
                    className="h-4 w-4 rounded text-green-600 focus:ring-green-500"
                  />
                  <label htmlFor="is_active" className="text-xs font-bold text-slate-800 cursor-pointer">
                    Visible on Landing Page
                  </label>
                </div>
              </div>

              <div className="pt-4">
                <button
                  type="submit"
                  className="w-full rounded-xl bg-slate-900 py-3 text-sm font-bold text-white transition-colors hover:bg-slate-800"
                >
                  {editingPlan ? "Save Changes" : "Create Pricing Plan"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </AdminLayout>
  );
}

function StatCard({ label, value, highlight, alert, icon }) {
  return (
    <div
      className={`relative overflow-hidden rounded-2xl border p-5 shadow-xs transition-all hover:shadow-md sm:p-6 ${
        highlight
          ? "border-green-200 bg-green-50/50"
          : alert
          ? "border-rose-200 bg-rose-50/50"
          : "border-slate-200 bg-white"
      }`}
    >
      <div className="flex items-center justify-between">
        <span className="text-[11px] font-black uppercase tracking-wider text-slate-500">
          {label}
        </span>
        {icon}
      </div>
      <div
        className={`mt-2 text-3xl font-black tracking-tight sm:text-4xl ${
          highlight ? "text-green-600" : alert ? "text-rose-600" : "text-slate-900"
        }`}
      >
        {value}
      </div>
    </div>
  );
}
