// @ts-nocheck
import { useEffect, useState } from "react"
import { Card, CardHeader, CardTitle, CardContent } from "./ui/card"
import { Avatar, AvatarFallback, AvatarImage } from "./ui/avatar"
import { Button } from "./ui/button"
import { MessageSquare, Heart } from "lucide-react"
import { apiClient } from "../lib/api-client"
import Link from "next/link"
import { formatDistanceToNow } from "date-fns"
import { fr } from "date-fns/locale"

interface Post {
    id: string
    content: string
    author: {
        // Backend returns these fields
        firstName?: string
        lastName?: string
        email?: string
        role?: string
        profileImage?: string | null
        profilePicture?: string | null // Alternative naming
        // Legacy support
        name?: string
        avatar?: string | null
    }
    likes: number
    comments: number
    createdAt: string
}

export function SocialFeedWidget() {
    const [posts, setPosts] = useState<Post[]>([])
    const [loading, setLoading] = useState(true)

    useEffect(() => {
        const fetchPosts = async () => {
            try {
                const response = await apiClient.get('/posts/recent?limit=3')
                if (response.success && Array.isArray(response.data)) {
                    setPosts(response.data as Post[])
                }
            } catch (error) {
                console.error("Failed to fetch recent posts:", error)
            } finally {
                setLoading(false)
            }
        }

        fetchPosts()
    }, [])

    // Helper to safely get display name
    const getAuthorName = (author: Post['author']) => {
        if (!author) return "Utilisateur"

        // Try to combine first and last name
        if (author.firstName || author.lastName) {
            return `${author.firstName || ''} ${author.lastName || ''}`.trim() || "Utilisateur"
        }

        // Fallback to name or legacy fields
        return author.name || "Utilisateur"
    }

    // Helper to safely get avatar
    const getAuthorAvatar = (author: Post['author']) => {
        if (!author) return undefined
        return author.avatar || author.profileImage || author.profilePicture || undefined
    }

    // Helper to safely get initials
    const getInitials = (name: string) => {
        return name.substring(0, 2).toUpperCase()
    }

    if (loading) {
        return (
            <Card className="h-full">
                <CardHeader>
                    <CardTitle>Quoi de neuf ?</CardTitle>
                </CardHeader>
                <CardContent className="space-y-4">
                    {[1, 2, 3].map((i) => (
                        <div key={i} className="flex gap-4 animate-pulse">
                            <div className="h-10 w-10 rounded-full bg-muted" />
                            <div className="space-y-2 flex-1">
                                <div className="h-4 w-3/4 bg-muted rounded" />
                                <div className="h-3 w-1/2 bg-muted rounded" />
                            </div>
                        </div>
                    ))}
                </CardContent>
            </Card>
        )
    }

    return (
        <Card className="h-full flex flex-col">
            <CardHeader className="pb-3">
                <div className="flex items-center justify-between">
                    <CardTitle className="text-lg font-semibold flex items-center gap-2">
                        <MessageSquare className="h-5 w-5 text-primary" />
                        Communauté
                    </CardTitle>
                    <Button variant="ghost" size="sm" asChild>
                        <Link href="/community">Voir tout</Link>
                    </Button>
                </div>
            </CardHeader>
            <CardContent className="flex-1 space-y-4 overflow-y-auto max-h-[400px]">
                {posts.length === 0 ? (
                    <div className="text-center text-muted-foreground py-8">
                        Aucune publication récente
                    </div>
                ) : (
                    posts.map((post) => {
                        const author = post.author || {}
                        const authorName = getAuthorName(author)
                        const authorAvatar = getAuthorAvatar(author)

                        return (
                            <div key={post.id} className="flex gap-3 group">
                                <Avatar className="h-8 w-8">
                                    <AvatarImage src={authorAvatar} alt={authorName} />
                                    <AvatarFallback>{getInitials(authorName)}</AvatarFallback>
                                </Avatar>
                                <div className="flex-1 space-y-1">
                                    <div className="flex items-center justify-between">
                                        <p className="text-sm font-medium leading-none">{authorName}</p>
                                        <span className="text-xs text-muted-foreground">
                                            {formatDistanceToNow(new Date(post.createdAt), { addSuffix: true, locale: fr })}
                                        </span>
                                    </div>
                                    <p className="text-sm text-muted-foreground line-clamp-2">
                                        {post.content}
                                    </p>
                                    <div className="flex items-center gap-4 pt-1">
                                        <div className="flex items-center gap-1 text-xs text-muted-foreground">
                                            <Heart className="h-3 w-3" />
                                            <span>{post.likes}</span>
                                        </div>
                                        <div className="flex items-center gap-1 text-xs text-muted-foreground">
                                            <MessageSquare className="h-3 w-3" />
                                            <span>{post.comments}</span>
                                        </div>
                                    </div>
                                </div>
                            </div>
                        )
                    })
                )}
            </CardContent>
        </Card>
    )
}
