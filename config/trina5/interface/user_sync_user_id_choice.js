function logmsg(msg){
    common.getLogger("************user_sync_user_id************").info(msg);
}
//用户同步到user_id枚举
tasks.user_sync_user_id = function($,taskContext, args){
    var user_list = $.queryService.select("user").findAll("user_gid","common_name");
    var user_id_choice_list = $.queryService.select("choice").eq("category", "user_id").findAll()
    logmsg("===查到的用户表数据为"+common.toJson(user_list))
    logmsg("===查到的枚举数据为"+common.toJson(user_id_choice_list))
    var insert_list=common.arrayList()
    if(user_list.size()>0){
        user_list.forEach(function (user){
            var select_choice_flag=false
            user_id_choice_list.forEach(function (user_id){
                if(user.user_gid==user_id.value){
                    //根据用户gid找到枚举数据,更新枚举里面的数据
                    select_choice_flag=true
                    if(!common.isNullOrEmpty(user.common_name)){
                        $.queryService.createUpdate("choice")
                                    .eq("choice_id", user_id.choice_id)
                                    .set("label", user.common_name)
                                    .update();
                    }
                }
            })
            if(!select_choice_flag && !common.isNullOrEmpty(user.common_name)){
                //根据用户gid找不到枚举数据,需要进行新增
                var insert_map=common.hashMap()
                insert_map.put("category","user_id")
                insert_map.put("label",user.common_name)
                insert_map.put("value",user.user_gid)
                insert_list.add(insert_map)
            }
        })
    }
    logmsg("--要新增的列表为"+common.toJson(insert_list))
    $.queryService.batchInsert("choice",insert_list);

}