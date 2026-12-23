import React from 'react';
import { Metadata } from 'next';
import { notFound, permanentRedirect } from 'next/navigation';
import { getJaddlArticleById, getJaddlArticleBySlug } from '@/lib/contentful/api';
import { loadWeekSlate } from '@/lib/articles/slate';
import { articleWeekLabel, articleWeekTag } from '@/lib/articles/week';
import { ArticleDetailClient } from './article-detail-client';

interface ArticlePageProps {
  params: Promise<{
    id: string;
  }>;
}

async function getArticle(identifier: string) {
  // First try to get by slug (new format)
  let article = await getJaddlArticleBySlug(identifier);
  
  // If not found, try to get by ID (legacy format)
  if (!article) {
    article = await getJaddlArticleById(identifier);
  }
  
  return article;
}

export async function generateMetadata(props: ArticlePageProps): Promise<Metadata> {
  const params = await props.params;
  const article = await getArticle(params.id);

  if (!article) {
    return {
      title: 'Article Not Found',
    };
  }

  // Build a rich description
  const weekType = articleWeekLabel(article.year, article.week, article.isPlayoff);

  const description = article.subtitle || 
    `${article.year} Season ${weekType} recap` + 
    (article.featuredTeams && article.featuredTeams.length > 0 ? 
      ` featuring ${article.featuredTeams.map(t => t.teamName).join(' and ')}` : 
      '');

  return {
    title: `${article.title} - JADDL News`,
    description,
    openGraph: {
      title: article.title,
      description,
      siteName: 'JADDL Fantasy Football League',
      type: 'article',
      images: article.featuredImage ? [
        {
          url: article.featuredImage.url,
          width: article.featuredImage.width,
          height: article.featuredImage.height,
          alt: article.featuredImage.alt || article.title,
        }
      ] : undefined,
      publishedTime: new Date(article.year, 0, 1).toISOString(), // Use Jan 1st of the article year
      modifiedTime: new Date(article.year, 0, 1).toISOString(),
      tags: article.tags,
    },
    twitter: {
      card: 'summary_large_image',
      title: article.title,
      description,
      images: article.featuredImage ? [article.featuredImage.url] : undefined,
    },
  };
}

export default async function ArticlePage(props: ArticlePageProps) {
  const params = await props.params;
  const article = await getArticle(params.id);

  if (!article) {
    notFound();
  }

  // One canonical URL per article. A link built from an old title, or from the
  // entry id, lands here and is forwarded rather than 404ing.
  if (params.id !== article.slug) {
    permanentRedirect(`/news/${article.slug}`);
  }

  // The rail's scores come from Supabase, never from the prose, so a recap
  // cannot disagree with the scoreboard beside it after a score correction.
  const slate = await loadWeekSlate(article.year, article.week, article.isPlayoff);

  return (
    <ArticleDetailClient
      article={article}
      slate={slate}
      weekLabel={articleWeekTag(article.year, article.week, article.isPlayoff)}
    />
  );
}
