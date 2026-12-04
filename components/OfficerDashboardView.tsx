import React, { useEffect, useState } from 'react';
import {
  AlertCircle,
  ClipboardList,
  AlertTriangle,
  BarChart3,
  MessageCircle,
  ChevronDown,
  ChevronUp,
  Send,
  ShieldCheck,
  Users,
  MapPin,
  Phone,
  Mail,
  Sprout,
  CheckCircle2,
  CalendarDays,
} from 'lucide-react';
import { UIContent, Language, DistrictAggregate, CommunityPost, CommunityReply, OfficerRecord } from '../types';
import { fetchDistrictAggregate } from '../services/outbreakService';
import { fetchDistrictPosts, fetchReplies, postReply, isFirebaseConfigured } from '../services/communityService';
import { describeAuthError } from '../services/authService';
import { ODISHA_DISTRICTS, findDistrict } from '../data/districts';
import { ODISHA_KVKS } from '../data/kvkOdisha';

interface OfficerDashboardViewProps {
  content: UIContent;
  lang: Language;
  officer: OfficerRecord;
}

const OfficerDashboardView: React.FC<OfficerDashboardViewProps> = ({ content, lang, officer }) => {
  const isOdia = lang === Language.ODIA;
  // Officers don't have a farm profile — default the district to their assigned one.
  const [district, setDistrict] = useState(findDistrict(officer.district || '')?.name || officer.district || '');
  const [error, setError] = useState('');
  const [loadedDistrict, setLoadedDistrict] = useState('');
  const [aggregate, setAggregate] = useState<DistrictAggregate | null>(null);
  const [posts, setPosts] = useState<CommunityPost[]>([]);
  const [loading, setLoading] = useState(false);
  const [expandedId, setExpandedId] = useState<string | null>(null);
  const [replies, setReplies] = useState<Record<string, CommunityReply[]>>({});
  const [replyText, setReplyText] = useState('');
  const [replyingTo, setReplyingTo] = useState<string | null>(null);
  const configured = isFirebaseConfigured();

  const load = async (d: string) => {
    const dd = d.trim();
    if (!configured || !dd) return;
    setLoading(true);
    setError('');
    // allSettled: if one part fails (e.g. reports blocked by rules) the other part
    // still shows, and the officer sees WHY instead of a blank screen.
    const [aggRes, postsRes] = await Promise.allSettled([fetchDistrictAggregate(dd), fetchDistrictPosts(dd)]);
    const empty: DistrictAggregate = { district: dd, totalReports: 0, diseaseCounts: {}, highSeverityCount: 0, cropCounts: {}, healthyCount: 0, last30DaysCount: 0, recentReports: [] };
    setAggregate(aggRes.status === 'fulfilled' && aggRes.value ? aggRes.value : empty);
    setPosts(postsRes.status === 'fulfilled' ? postsRes.value : []);
    const failed = [aggRes, postsRes].find((r) => r.status === 'rejected') as PromiseRejectedResult | undefined;
    if (failed) setError(describeAuthError(failed.reason, isOdia));
    setLoadedDistrict(dd);
    setExpandedId(null);
    setReplies({});
    setLoading(false);
  };

  useEffect(() => {
    if (district) load(district);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const toggleExpand = async (postId: string) => {
    if (expandedId === postId) {
      setExpandedId(null);
      return;
    }
    setExpandedId(postId);
    setReplyText('');
    if (!replies[postId]) {
      try {
        const data = await fetchReplies(postId);
        setReplies((prev) => ({ ...prev, [postId]: data }));
      } catch (err) {
        setError(describeAuthError(err, isOdia));
      }
    }
  };

  const handleOfficerReply = async (postId: string) => {
    if (!replyText.trim()) return;
    setReplyingTo(postId);
    const officerLabel = isOdia ? `KVK ଅଫିସର୍ · ${district.trim()}` : `KVK Officer · ${district.trim()}`;
    try {
      await postReply(postId, replyText.trim(), officerLabel, 'officer');
      setReplyText('');
      const data = await fetchReplies(postId);
      setReplies((prev) => ({ ...prev, [postId]: data }));
    } catch (err) {
      setError(describeAuthError(err, isOdia));
    } finally {
      setReplyingTo(null);
    }
  };

  if (!configured) {
    return (
      <div className="max-w-2xl mx-auto px-4 pt-10">
        <div className="bg-amber-50 dark:bg-amber-900/20 border border-amber-100 dark:border-amber-800 rounded-2xl p-5 flex gap-3">
          <AlertCircle className="w-5 h-5 text-amber-600 shrink-0 mt-0.5" />
          <p className={`text-sm text-amber-800 dark:text-amber-300 ${isOdia ? 'font-odia' : ''}`}>{content.communityNotConfigured}</p>
        </div>
      </div>
    );
  }

  const sortedDiseases: [string, number][] = aggregate
    ? (Object.entries(aggregate.diseaseCounts) as [string, number][]).sort((a, b) => b[1] - a[1])
    : [];
  const maxCount: number = sortedDiseases.length ? sortedDiseases[0][1] : 1;

  return (
    <div className="max-w-2xl mx-auto px-4 pt-6 pb-24">
      {/* Officer identity banner */}
      <div className="bg-indigo-50 dark:bg-indigo-900/20 border border-indigo-100 dark:border-indigo-800 rounded-2xl px-4 py-3 mb-4 flex items-center gap-2">
        <ShieldCheck className="w-4 h-4 text-indigo-600 shrink-0" />
        <p className={`text-xs text-indigo-800 dark:text-indigo-300 ${isOdia ? 'font-odia' : ''}`}>
          {content.officerLoggedInAs} · {officer.name || officer.email}
        </p>
      </div>

      <div className="flex gap-2 mb-5">
        <select
          value={district}
          onChange={(e) => { setDistrict(e.target.value); load(e.target.value); }}
          className={`flex-1 border border-slate-200 dark:border-slate-600 bg-white dark:bg-slate-900 dark:text-white rounded-lg px-3 py-2 text-sm ${isOdia ? 'font-odia' : ''}`}
        >
          <option value="">{content.farmProfileDistrict}</option>
          {district && !findDistrict(district) && <option value={district}>{district}</option>}
          {ODISHA_DISTRICTS.map((d) => (
            <option key={d.name} value={d.name}>{isOdia ? `${d.odia} (${d.name})` : d.name}</option>
          ))}
        </select>
        <button
          onClick={() => load(district)}
          className={`px-4 rounded-lg bg-slate-800 dark:bg-emerald-600 text-white text-sm font-semibold ${isOdia ? 'font-odia' : ''}`}
        >
          <BarChart3 className="w-4 h-4" />
        </button>
      </div>

      {loading && <p className="text-center text-sm text-slate-400 py-6">{isOdia ? 'ଲୋଡ୍ ହେଉଛି...' : 'Loading...'}</p>}

      {!loading && !aggregate && !error && (
        <p className={`text-center text-slate-500 dark:text-slate-400 text-sm py-6 ${isOdia ? 'font-odia' : ''}`}>
          {isOdia ? 'ଆପଣଙ୍କ ଜିଲ୍ଲା ବାଛନ୍ତୁ।' : 'Choose your district to see its information.'}
        </p>
      )}

      {!loading && error && (
        <div className="bg-red-50 dark:bg-red-900/20 border border-red-100 dark:border-red-800 rounded-2xl p-4 mb-4 flex gap-2">
          <AlertCircle className="w-4 h-4 text-red-600 shrink-0 mt-0.5" />
          <p className={`text-sm text-red-700 dark:text-red-300 ${isOdia ? 'font-odia' : ''}`}>{error}</p>
        </div>
      )}

      {!loading && aggregate && (() => {
        const d = findDistrict(loadedDistrict);
        const kvk = ODISHA_KVKS.find((k) => d && (k.district === d.name || d.aliases.includes(k.district)));
        if (!kvk) return null;
        return (
          <div className="bg-white dark:bg-slate-800 border border-slate-100 dark:border-slate-700 rounded-2xl p-4 mb-4">
            <p className={`text-sm font-bold text-slate-800 dark:text-slate-100 mb-2 ${isOdia ? 'font-odia' : ''}`}>{kvk.name}</p>
            <p className={`text-xs text-slate-500 dark:text-slate-400 flex gap-1.5 mb-1 ${isOdia ? 'font-odia' : ''}`}>
              <MapPin className="w-3.5 h-3.5 shrink-0 mt-0.5" /> {isOdia ? kvk.addressOdia : kvk.address}
            </p>
            <p className="text-xs text-slate-500 dark:text-slate-400 flex flex-wrap gap-x-4 gap-y-1">
              <a href={`tel:${kvk.phone}`} className="flex items-center gap-1 hover:text-emerald-600"><Phone className="w-3.5 h-3.5" /> {kvk.phone}</a>
              <a href={`mailto:${kvk.email}`} className="flex items-center gap-1 hover:text-emerald-600"><Mail className="w-3.5 h-3.5" /> {kvk.email}</a>
            </p>
          </div>
        );
      })()}

      {!loading && aggregate && aggregate.totalReports === 0 && (
        <p className={`text-center text-slate-500 dark:text-slate-400 text-sm py-6 ${isOdia ? 'font-odia' : ''}`}>{content.officerNoData}</p>
      )}

      {!loading && aggregate && aggregate.totalReports > 0 && (
        <div>
          <div className="grid grid-cols-2 gap-3 mb-5">
            <div className="bg-white dark:bg-slate-800 border border-slate-100 dark:border-slate-700 rounded-2xl p-4 flex items-center gap-3">
              <ClipboardList className="w-6 h-6 text-slate-500 shrink-0" />
              <div>
                <p className={`text-xs text-slate-400 ${isOdia ? 'font-odia' : ''}`}>{content.officerTotalReports}</p>
                <p className="text-xl font-bold text-slate-800 dark:text-slate-100">{aggregate.totalReports}</p>
              </div>
            </div>
            <div className="bg-white dark:bg-slate-800 border border-slate-100 dark:border-slate-700 rounded-2xl p-4 flex items-center gap-3">
              <AlertTriangle className="w-6 h-6 text-red-500 shrink-0" />
              <div>
                <p className={`text-xs text-slate-400 ${isOdia ? 'font-odia' : ''}`}>{content.officerHighSeverity}</p>
                <p className="text-xl font-bold text-red-700 dark:text-red-400">{aggregate.highSeverityCount}</p>
              </div>
            </div>
            <div className="bg-white dark:bg-slate-800 border border-slate-100 dark:border-slate-700 rounded-2xl p-4 flex items-center gap-3">
              <CheckCircle2 className="w-6 h-6 text-emerald-500 shrink-0" />
              <div>
                <p className={`text-xs text-slate-400 ${isOdia ? 'font-odia' : ''}`}>{isOdia ? 'ସୁସ୍ଥ ଫସଲ' : 'Healthy crops'}</p>
                <p className="text-xl font-bold text-emerald-700 dark:text-emerald-400">{aggregate.healthyCount}</p>
              </div>
            </div>
            <div className="bg-white dark:bg-slate-800 border border-slate-100 dark:border-slate-700 rounded-2xl p-4 flex items-center gap-3">
              <CalendarDays className="w-6 h-6 text-indigo-500 shrink-0" />
              <div>
                <p className={`text-xs text-slate-400 ${isOdia ? 'font-odia' : ''}`}>{isOdia ? 'ଗତ ୩୦ ଦିନ' : 'Last 30 days'}</p>
                <p className="text-xl font-bold text-slate-800 dark:text-slate-100">{aggregate.last30DaysCount}</p>
              </div>
            </div>
          </div>

          {Object.keys(aggregate.cropCounts).length > 0 && (
            <div className="bg-white dark:bg-slate-800 border border-slate-100 dark:border-slate-700 rounded-2xl p-5 mb-5">
              <h3 className={`text-sm font-bold text-slate-700 dark:text-slate-200 mb-3 flex items-center gap-2 ${isOdia ? 'font-odia' : ''}`}>
                <Sprout className="w-4 h-4 text-emerald-600" /> {isOdia ? 'ଫସଲ ଅନୁଯାୟୀ ରିପୋର୍ଟ' : 'Reports by crop'}
              </h3>
              <div className="flex flex-wrap gap-2">
                {(Object.entries(aggregate.cropCounts) as [string, number][]).sort((a, b) => b[1] - a[1]).map(([crop, n]) => (
                  <span key={crop} className="text-xs px-2.5 py-1 rounded-full bg-emerald-50 dark:bg-emerald-900/30 text-emerald-800 dark:text-emerald-300">
                    {crop} · {n}
                  </span>
                ))}
              </div>
            </div>
          )}

          <div className="bg-white dark:bg-slate-800 border border-slate-100 dark:border-slate-700 rounded-2xl p-5">
            <h3 className={`text-sm font-bold text-slate-700 dark:text-slate-200 mb-3 ${isOdia ? 'font-odia' : ''}`}>
              {content.officerTopDiseases}
            </h3>
            <div className="space-y-3">
              {sortedDiseases.map(([name, count]) => (
                <div key={name}>
                  <div className="flex justify-between text-xs mb-1">
                    <span className="text-slate-600 dark:text-slate-300">{name}</span>
                    <span className="text-slate-400">{count}</span>
                  </div>
                  <div className="w-full bg-slate-100 dark:bg-slate-700 rounded-full h-2">
                    <div
                      className="bg-red-500 h-2 rounded-full"
                      style={{ width: `${Math.max(6, (count / maxCount) * 100)}%` }}
                    />
                  </div>
                </div>
              ))}
              {sortedDiseases.length === 0 && (
                <p className="text-xs text-slate-400">{isOdia ? 'ସମସ୍ତ ରିପୋର୍ଟ ସୁସ୍ଥ ଫସଲର' : 'All reports were healthy crops'}</p>
              )}
            </div>
          </div>
          <p className={`text-[11px] text-slate-400 dark:text-slate-500 mt-4 text-center ${isOdia ? 'font-odia' : ''}`}>
            {isOdia
              ? 'ଏହା ଶସ୍ୟରକ୍ଷକ ବ୍ୟବହାରକାରୀଙ୍କ ସ୍ୱେଚ୍ଛାରେ ସେୟାର୍ କରାଯାଇଥିବା ତଥ୍ୟ ଉପରେ ଆଧାରିତ, ସରକାରୀ ତଥ୍ୟ ନୁହେଁ।'
              : "Based on data voluntarily shared by Shasyarakshak users, not official government statistics."}
          </p>

          <div className="bg-white dark:bg-slate-800 border border-slate-100 dark:border-slate-700 rounded-2xl p-5 mt-5">
            <h3 className={`text-sm font-bold text-slate-700 dark:text-slate-200 mb-3 ${isOdia ? 'font-odia' : ''}`}>
              {isOdia ? 'ସାମ୍ପ୍ରତିକ ରିପୋର୍ଟ' : 'Recent reports'}
            </h3>
            <div className="divide-y divide-slate-100 dark:divide-slate-700">
              {aggregate.recentReports.map((r, i) => (
                <div key={i} className="py-2 flex items-center justify-between gap-2 text-xs">
                  <div>
                    <p className="text-slate-700 dark:text-slate-200 font-medium">{r.isHealthy ? (isOdia ? 'ସୁସ୍ଥ' : 'Healthy') : r.diagnosisName}</p>
                    <p className="text-slate-400">{r.cropType} · {new Date(r.createdAt).toLocaleDateString()}</p>
                  </div>
                  {!r.isHealthy && r.severity && (
                    <span className={`px-2 py-0.5 rounded-full shrink-0 ${r.severity === 'High' ? 'bg-red-100 text-red-700' : r.severity === 'Medium' ? 'bg-amber-100 text-amber-700' : 'bg-slate-100 text-slate-600'}`}>
                      {r.severity}
                    </span>
                  )}
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* Farmer questions queue — the officer can answer with a verified KVK badge. */}
      {!loading && aggregate && (
        <div className="mt-8">
          <div className="flex items-center gap-2 mb-3">
            <Users className="w-5 h-5 text-indigo-600" />
            <h3 className={`text-sm font-bold text-slate-700 dark:text-slate-200 ${isOdia ? 'font-odia' : ''}`}>
              {content.officerQuestionsTitle}
            </h3>
          </div>

          {posts.length === 0 ? (
            <p className={`text-center text-slate-500 dark:text-slate-400 text-sm py-8 ${isOdia ? 'font-odia' : ''}`}>{content.officerNoQuestions}</p>
          ) : (
            <div className="space-y-3">
              {posts.map((post) => (
                <div key={post.id} className="bg-white dark:bg-slate-800 border border-slate-100 dark:border-slate-700 rounded-2xl overflow-hidden">
                  <button onClick={() => toggleExpand(post.id)} className="w-full text-left p-4">
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <p className={`font-medium text-slate-800 dark:text-slate-100 text-sm ${isOdia ? 'font-odia' : ''}`}>{post.question}</p>
                        <p className="text-xs text-slate-400 mt-1">{post.authorLabel} · {new Date(post.createdAt).toLocaleDateString()}</p>
                      </div>
                      {expandedId === post.id ? (
                        <ChevronUp className="w-4 h-4 text-slate-400 shrink-0" />
                      ) : (
                        <ChevronDown className="w-4 h-4 text-slate-400 shrink-0" />
                      )}
                    </div>
                  </button>

                  {expandedId === post.id && (
                    <div className="border-t border-slate-100 dark:border-slate-700 p-4 bg-slate-50 dark:bg-slate-900/40">
                      <div className="space-y-2 mb-3">
                        {(replies[post.id] || []).map((r) => {
                          const isOfficer = r.authorRole === 'officer';
                          return (
                            <div key={r.id} className="flex items-start gap-2">
                              {isOfficer ? (
                                <ShieldCheck className="w-3.5 h-3.5 text-emerald-500 mt-1 shrink-0" />
                              ) : (
                                <MessageCircle className="w-3.5 h-3.5 text-slate-400 mt-1 shrink-0" />
                              )}
                              <div>
                                <p className={`text-sm text-slate-700 dark:text-slate-200 ${isOdia ? 'font-odia' : ''}`}>{r.text}</p>
                                <p className="text-[11px] flex items-center gap-1 flex-wrap">
                                  <span className={isOfficer ? 'text-emerald-600 dark:text-emerald-400 font-semibold' : 'text-slate-400'}>{r.authorLabel}</span>
                                  {isOfficer && (
                                    <span className={`inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded-full bg-emerald-100 dark:bg-emerald-900/30 text-emerald-700 dark:text-emerald-300 text-[10px] font-medium ${isOdia ? 'font-odia' : ''}`}>
                                      <ShieldCheck className="w-2.5 h-2.5" />
                                      {content.officerReplyBadge}
                                    </span>
                                  )}
                                </p>
                              </div>
                            </div>
                          );
                        })}
                        {(replies[post.id] || []).length === 0 && (
                          <p className="text-xs text-slate-400">{isOdia ? 'ଏପର୍ଯ୍ୟନ୍ତ କୌଣସି ଉତ୍ତର ନାହିଁ' : 'No replies yet'}</p>
                        )}
                      </div>
                      <div className="flex gap-2">
                        <input
                          type="text"
                          value={expandedId === post.id ? replyText : ''}
                          onChange={(e) => setReplyText(e.target.value)}
                          onKeyDown={(e) => e.key === 'Enter' && handleOfficerReply(post.id)}
                          placeholder={content.officerReplyPlaceholder}
                          className={`flex-1 border border-slate-200 dark:border-slate-600 dark:bg-slate-800 dark:text-white rounded-lg px-3 py-1.5 text-sm ${isOdia ? 'font-odia' : ''}`}
                        />
                        <button
                          onClick={() => handleOfficerReply(post.id)}
                          disabled={replyingTo === post.id || !replyText.trim()}
                          className="w-9 h-9 rounded-lg bg-emerald-600 text-white flex items-center justify-center shrink-0 disabled:opacity-40"
                        >
                          <Send className="w-4 h-4" />
                        </button>
                      </div>
                    </div>
                  )}
                </div>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
};

export default OfficerDashboardView;
