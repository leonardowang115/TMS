/**
* 欧洲订单发放同时，推送邮件信息；
* 订单信息row
* @auth hss
*/
common.eu_order_send_email = function ($, orderList) {
    var emailList = common.arrayList();
      //===查询用户信息、邮箱===
      var userMap = common.hashMap();
      var usetList = $.queryService.select("user").findAll()
      usetList.forEach(function(usr){
         userMap.put(usr.common_name,usr.email);
      })
      //查询所有邮箱
       var workMap= common.hashMap();
      var emailGroup = $.queryService.select("eu_email_group").findAll();
      emailGroup.forEach(function(gp){
         workMap.put(gp.work_group,gp.email);
      })
     //循环获取数据
      orderList.forEach(function(row){
         //客户名+头PI+incoterm+放货次数
         var title=row.customer_name + row.customer_pi_no+row.inco_term+row.release_count;
         var content = "欧洲订单测试邮件发送"
         //非RMA/备货、港口直发订单：
          if(row.channel!="RMA" && row.business_type!="Stock" && row.lane_type=="direct"){
               //业务类型为销售,渠道为分销,联系人通过订单表头TSW Owner找到对应用户信息邮箱地址,并发送
               if(row.business_type=="Sales" && row.channel=="DISTRIBUTION" && !common.isNullOrEmptyNew(row.owner)){
                  var emailD = userMap.get(row.owner);//获取邮箱
                      emailList.add(emailD);
               }
               //如果没有联系发送失败
               if(emailList.size==0){
                  return;
               }
               //同时欧洲物流组全体也发送  
               if(emailList.size()>0 && workMap.get("ALL")!=null){
                   //查询工作组邮箱
                     emailList.add(workMap.get("ALL"));
               }
              //截取PI,获取第一个杠之前的数据
              if(!common.isNullOrEmptyNew(row.customer_pi_no)){
                 var result = row.customer_pi_no.split("-");
                   if(result=="TSW" && workMap.get("TSW")!=null){
                      emailList.add(workMap.get("TSW"));

                   }else if(result=="TSP" && workMap.get("TSP")!=null){
                     emailList.add(workMap.get("TSP"));

                   }else if(result=="TLB" && workMap.get("TLB")!=null){
                        emailList.add(workMap.get("TLB"));

                   }else if(result=="TIL" && workMap.get("TIL")!=null){
                      emailList.add(workMap.get("TIL"));

                   }else{
                     if(workMap.get("other")!=null){
                        emailList.add(workMap.get("other"));
                     }
                  }
              }
          }
          logger.info("emailList=========="+emailList)
          //每个订单发送一次
          messageEmailService.send(title, content, emailList, null, "trina_solar_account");//标题、内容、收件人、附件、消息配置代码

       });
}


actions.eu_order_send_email_ac = function ($, namespace, request, response) {
   var actionData = request.body;
   var rows = actionData.selectedRows;
   //调用发送邮件
   common.eu_order_send_email($, rows);
   //返回信息
   response.code = "none";
   response.message =$.getProject().getMessageSourceAccessor().getMessage("response.success");
}