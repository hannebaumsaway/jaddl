import { getJaddlArticles } from '@/lib/contentful/api';

export async function generateStaticParams() {
  try {
    const articles = await getJaddlArticles(1000); // Get all articles
    
    return articles.map((article) => ({
      id: article.slug,
    }));
  } catch (error) {
    console.error('Error generating static params for news articles:', error);
    return [];
  }
}
