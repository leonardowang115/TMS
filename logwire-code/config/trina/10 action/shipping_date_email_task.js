function logmsg(msg){
    common.getLogger("************shipping_date_email_task************").info(msg);
}
var Collectors = Java.type("java.util.stream.Collectors");
//修改船期定时发送邮件
tasks.shipping_date_email = function($,taskContext, args){
    //查询修改船期修改记录
    var nowdate = $.now();
    var hour= nowdate.toString().substring(11,13);
    logmsg("===========hour========" + hour);

    if(hour>="13"){
        var shipping_date_log_sql="select * from tri_shipping_date_log where insert_date>=sysdate-5/24-1/3 and insert_date<=sysdate-1/3"
        var shipping_date_list = $.queryService.jdbcTemplate.queryForList(shipping_date_log_sql);

    }else{
        var shipping_date_log_sql="select * from tri_shipping_date_log where insert_date>=sysdate-19/24-1/3 and insert_date<=sysdate-1/3"
        var shipping_date_list = $.queryService.jdbcTemplate.queryForList(shipping_date_log_sql);
    }

    logmsg("===========shipping_date========" + shipping_date_list);
    logmsg("===========shipping========" + shipping_date_list.size());

    if(shipping_date_list.size()>0){
        //将基础订单号进行分组
        var order_base_gid_map = shipping_date_list.stream().collect(Collectors.groupingBy(function (shipping_date_list) {
            return shipping_date_list.order_base_gid
        }));
        //遍历基础订单号
        var change_map=common.hashMap();
        var dc_map=common.hashMap();
        order_base_gid_map.forEach(function(key,list) {
            var change="" ;
            list.forEach(function (shipping_date_list) {
                change+=shipping_date_list.change_message
            })
            change_map.put(key,change)
            var bl_event_list=$.queryService.select("bl_event").eq("order_base_gid",key).eq("bl_event_code","booking_commission").orderBy("insert_date", "DESC").findAll("insert_user")
            if (bl_event_list.length){
                dc_map.put(key,bl_event_list[0].insert_user)
            }else{
                dc_map.put(key,"")
            }
        })
        var ob_gid_list = common.arrayList();
         for (var i=0; i<shipping_date_list.size();i++) {
                ob_gid_list.add(shipping_date_list[i].order_base_gid)
        }
        logmsg("===========ob_gid_list========" + ob_gid_list);
        var ob_list = $.queryService.select("order_base_query").in("order_base_gid",ob_gid_list).findAll()
        logmsg("===========ob__list========" + ob_list);
        //销售区域进行分组
        var region_map = ob_list.stream().collect(Collectors.groupingBy(function (ob_list) {
            //return ob_list.region
            return ob_list.region==null?"":ob_list.region
        }));
        region_map.forEach(function(key,list) {
            logmsg("===========区域为========" + key);
            logmsg("===========list========" + list);
            common.sendEmailToGuAndWorkGroupTotal($, list, null, null, list[0].push_cms, true, null, '修改船期',null,change_map,dc_map)

        })

     }

}