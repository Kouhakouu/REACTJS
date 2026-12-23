import { ArticleNotFound } from '@/components/news/newsDetail'
import FloorPanel from '@/components/tower/FloorPanel'
import { newsData } from '@/data/newsData'

const NewsDetailPage = ({ params }: { params: { slug: string } }) =>
    newsData.some(({ slug }) => slug === params.slug) ? <FloorPanel /> : <ArticleNotFound />

export default NewsDetailPage
